import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Upload, CheckCircle, XCircle, Package, ExternalLink } from "lucide-react";

interface PreconditionCheck {
  check: string;
  passed: boolean;
  detail: string;
}

interface PublishPackage {
  id: string;
  packageName: string;
  captionSummary: string | null;
  hashtagSet: string[];
  ctaText: string | null;
  createdAt: string;
}

export default function PublishStep() {
  const { id: projectId } = useParams<{ id: string }>();
  const [checks, setChecks] = useState<PreconditionCheck[]>([]);
  const [canPublish, setCanPublish] = useState(false);
  const [packages, setPackages] = useState<PublishPackage[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const [preRes, pkgRes] = await Promise.all([
        fetch(`/api/creative-projects/${projectId}/publish-preconditions`),
        fetch(`/api/creative-projects/${projectId}/publish-packages`),
      ]);
      if (preRes.ok) {
        const data = await preRes.json();
        setChecks(data.checks);
        setCanPublish(data.canPublish);
      }
      if (pkgRes.ok) {
        setPackages(await pkgRes.json());
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [projectId]);

  const handleAutoPublish = async () => {
    if (!projectId) return;
    setPublishing(true);
    try {
      const res = await fetch(`/api/creative-projects/${projectId}/auto-publish`, { method: "POST" });
      if (res.ok) await fetchData();
    } finally {
      setPublishing(false);
    }
  };

  if (loading) {
    return <div className="text-center py-12 text-gray-500">Đang tải...</div>;
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-white">Xuất bản</h2>

      {/* Precondition Checks */}
      <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
        <h3 className="text-sm font-medium text-gray-400 mb-3">Điều kiện xuất bản</h3>
        <div className="space-y-2">
          {checks.map((check, i) => (
            <div key={i} className="flex items-center gap-3">
              {check.passed
                ? <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                : <XCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
              }
              <div>
                <span className="text-white text-sm font-medium">{check.check}</span>
                <span className="text-gray-400 text-sm ml-2">— {check.detail}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Publish Action */}
      {packages.length === 0 && (
        <button
          onClick={handleAutoPublish}
          disabled={!canPublish || publishing}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Upload className="w-5 h-5" />
          {publishing ? "Đang xuất bản..." : "Xuất bản tự động"}
        </button>
      )}

      {/* Published Packages */}
      {packages.length > 0 && (
        <div className="space-y-4">
          <div className="bg-green-900/30 border border-green-700 rounded-lg p-4 flex items-center gap-3">
            <CheckCircle className="w-6 h-6 text-green-400" />
            <span className="text-green-300 font-medium">Đã xuất bản thành công!</span>
          </div>

          {packages.map((pkg) => (
            <div key={pkg.id} className="bg-gray-800 rounded-lg p-4 border border-gray-700">
              <div className="flex items-center gap-2 mb-3">
                <Package className="w-5 h-5 text-indigo-400" />
                <span className="text-white font-medium">{pkg.packageName}</span>
              </div>

              {pkg.captionSummary && (
                <p className="text-sm text-gray-300 mb-2">{pkg.captionSummary}</p>
              )}

              {pkg.hashtagSet.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {pkg.hashtagSet.map((tag, i) => (
                    <span key={i} className="text-xs bg-indigo-900/50 text-indigo-300 px-2 py-0.5 rounded">
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {pkg.ctaText && (
                <div className="flex items-center gap-1 text-sm text-gray-400">
                  <ExternalLink className="w-3 h-3" />
                  CTA: <span className="text-white">{pkg.ctaText}</span>
                </div>
              )}

              <div className="mt-3 flex gap-2">
                {["TikTok", "Instagram Reels", "YouTube Shorts"].map((platform) => (
                  <span key={platform} className="text-xs bg-gray-700 text-gray-300 px-2 py-1 rounded">
                    {platform}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
