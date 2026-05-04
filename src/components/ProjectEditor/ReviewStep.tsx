import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle, XCircle, Clock, Send, AlertTriangle } from "lucide-react";

interface ReviewJob {
  id: string;
  reviewType: string;
  decision: string;
  reviewerActor: string;
  notes: string | null;
  requiredChanges: string[];
  createdAt: string;
  decidedAt: string | null;
}

export default function ReviewStep() {
  const { id: projectId } = useParams<{ id: string }>();
  const [reviews, setReviews] = useState<ReviewJob[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchReviews = async () => {
    if (!projectId) return;
    const res = await fetch(`/api/creative-projects/${projectId}/reviews`);
    if (res.ok) setReviews(await res.json());
  };

  useEffect(() => { fetchReviews(); }, [projectId]);

  const handleSubmitForReview = async () => {
    if (!projectId) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/creative-projects/${projectId}/submit-for-review`, { method: "POST" });
      if (res.ok) await fetchReviews();
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (reviewId: string) => {
    setLoading(true);
    try {
      await fetch(`/api/review-jobs/${reviewId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: "Đã duyệt" }),
      });
      await fetchReviews();
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (reviewId: string) => {
    const notes = prompt("Ghi chú yêu cầu chỉnh sửa:");
    if (!notes) return;
    setLoading(true);
    try {
      await fetch(`/api/review-jobs/${reviewId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes, requiredChanges: [notes] }),
      });
      await fetchReviews();
    } finally {
      setLoading(false);
    }
  };

  const allApproved = reviews.length > 0 && reviews.every(r => r.decision === "approved");
  const hasRejected = reviews.some(r => r.decision === "rejected");

  const decisionIcon = (decision: string) => {
    switch (decision) {
      case "approved": return <CheckCircle className="w-5 h-5 text-green-500" />;
      case "rejected": return <XCircle className="w-5 h-5 text-red-500" />;
      default: return <Clock className="w-5 h-5 text-yellow-500" />;
    }
  };

  const decisionLabel = (decision: string) => {
    switch (decision) {
      case "approved": return "Đã duyệt";
      case "rejected": return "Cần chỉnh sửa";
      default: return "Chờ duyệt";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Đánh giá & Phê duyệt</h2>
        {reviews.length === 0 && (
          <button
            onClick={handleSubmitForReview}
            disabled={submitting}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {submitting ? "Đang gửi..." : "Gửi duyệt"}
          </button>
        )}
      </div>

      {allApproved && (
        <div className="bg-green-900/30 border border-green-700 rounded-lg p-4 flex items-center gap-3">
          <CheckCircle className="w-6 h-6 text-green-400" />
          <span className="text-green-300 font-medium">Tất cả đã được phê duyệt! Bạn có thể xuất bản.</span>
        </div>
      )}

      {hasRejected && (
        <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 flex items-center gap-3">
          <AlertTriangle className="w-6 h-6 text-red-400" />
          <span className="text-red-300 font-medium">Có yêu cầu chỉnh sửa. Vui lòng xem chi tiết bên dưới.</span>
        </div>
      )}

      {reviews.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>Chưa có đánh giá nào. Gửi duyệt để bắt đầu quy trình kiểm duyệt.</p>
        </div>
      )}

      <div className="space-y-4">
        {reviews.map((review) => (
          <div
            key={review.id}
            className="bg-gray-800 rounded-lg p-4 border border-gray-700"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                {decisionIcon(review.decision)}
                <div>
                  <span className="text-white font-medium capitalize">
                    {review.reviewType === "compliance_review" ? "Kiểm duyệt tuân thủ" : "Đánh giá thương hiệu"}
                  </span>
                  <span className="ml-2 text-sm text-gray-400">
                    ({review.reviewerActor === "auto" ? "Tự động" : "Thủ công"})
                  </span>
                </div>
              </div>
              <span className={`text-sm font-medium ${
                review.decision === "approved" ? "text-green-400" :
                review.decision === "rejected" ? "text-red-400" : "text-yellow-400"
              }`}>
                {decisionLabel(review.decision)}
              </span>
            </div>

            {review.notes && (
              <p className="text-sm text-gray-300 mb-3 bg-gray-900 p-2 rounded">
                {review.notes}
              </p>
            )}

            {review.requiredChanges.length > 0 && (
              <ul className="text-sm text-red-300 list-disc list-inside mb-3">
                {review.requiredChanges.map((change, i) => (
                  <li key={i}>{change}</li>
                ))}
              </ul>
            )}

            {review.decision === "pending" && (
              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => handleApprove(review.id)}
                  disabled={loading}
                  className="flex items-center gap-1 px-3 py-1.5 bg-green-700 text-white rounded hover:bg-green-600 text-sm disabled:opacity-50"
                >
                  <CheckCircle className="w-4 h-4" /> Phê duyệt
                </button>
                <button
                  onClick={() => handleReject(review.id)}
                  disabled={loading}
                  className="flex items-center gap-1 px-3 py-1.5 bg-red-700 text-white rounded hover:bg-red-600 text-sm disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" /> Yêu cầu chỉnh sửa
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
