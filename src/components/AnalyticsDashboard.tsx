import { useEffect, useState } from "react";
import { BarChart3, TrendingUp, Eye, MousePointerClick, ShoppingCart, DollarSign } from "lucide-react";

interface DashboardData {
  statusCounts: Record<string, number>;
  totals: {
    totalImpressions: number;
    totalViews: number;
    totalClicks: number;
    totalConversions: number;
    totalRevenue: number;
    totalSpend: number;
  };
  topProjects: { id: string; title: string; status: string; totalViews: number; totalConversions: number; totalRevenue: number }[];
  recentProjects: { id: string; title: string; status: string; created_at: string; updated_at: string }[];
  categoryPerformance: { categoryName: string; code: string; projectCount: number; totalViews: number; totalConversions: number }[];
  activeExperiments: any[];
}

const statusLabels: Record<string, string> = {
  draft: "Bản nháp",
  strategy_ready: "Chiến lược sẵn sàng",
  planned: "Đã lên kế hoạch",
  generating: "Đang tạo",
  generated: "Đã tạo xong",
  in_review: "Đang duyệt",
  needs_revision: "Cần chỉnh sửa",
  approved: "Đã duyệt",
  published: "Đã xuất bản",
  archived: "Lưu trữ",
};

const statusColors: Record<string, string> = {
  draft: "bg-gray-600",
  strategy_ready: "bg-blue-600",
  planned: "bg-cyan-600",
  generating: "bg-yellow-600",
  generated: "bg-orange-600",
  in_review: "bg-purple-600",
  needs_revision: "bg-red-600",
  approved: "bg-green-600",
  published: "bg-emerald-600",
  archived: "bg-gray-500",
};

function MetricCard({ icon: Icon, label, value, sub }: { icon: any; label: string; value: string | number; sub?: string }) {
  return (
    <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
      <div className="flex items-center gap-2 mb-1">
        <Icon className="w-4 h-4 text-indigo-400" />
        <span className="text-sm text-gray-400">{label}</span>
      </div>
      <div className="text-2xl font-bold text-white">{typeof value === "number" ? value.toLocaleString("vi-VN") : value}</div>
      {sub && <div className="text-xs text-gray-500 mt-1">{sub}</div>}
    </div>
  );
}

export default function AnalyticsDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/analytics/dashboard")
      .then(r => r.json())
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-10 text-gray-500">Đang tải dữ liệu...</div>;
  if (!data) return <div className="p-10 text-red-400">Không thể tải dữ liệu analytics</div>;

  const statusCounts = data.statusCounts || {};
  const totals = data.totals || { totalImpressions: 0, totalViews: 0, totalClicks: 0, totalConversions: 0, totalRevenue: 0, totalSpend: 0 };
  const topProjects = data.topProjects || [];
  const recentProjects = data.recentProjects || [];
  const categoryPerformance = data.categoryPerformance || [];
  const activeExperiments = data.activeExperiments || [];
  const totalProjects = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  return (
    <div className="p-10 space-y-8 max-w-7xl mx-auto">
      <div className="flex items-center gap-3">
        <BarChart3 className="w-7 h-7 text-indigo-400" />
        <h1 className="text-2xl font-bold text-white">Bảng điều khiển Analytics</h1>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <MetricCard icon={Eye} label="Lượt xem" value={totals.totalViews} />
        <MetricCard icon={MousePointerClick} label="Lượt click" value={totals.totalClicks} />
        <MetricCard icon={ShoppingCart} label="Chuyển đổi" value={totals.totalConversions} />
        <MetricCard icon={DollarSign} label="Doanh thu" value={`${totals.totalRevenue.toLocaleString("vi-VN")}đ`} />
        <MetricCard icon={DollarSign} label="Chi phí" value={`${totals.totalSpend.toLocaleString("vi-VN")}đ`} />
        <MetricCard
          icon={TrendingUp}
          label="ROAS"
          value={totals.totalSpend > 0 ? (totals.totalRevenue / totals.totalSpend).toFixed(2) : "—"}
        />
      </div>

      {/* Status Distribution */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-lg font-semibold text-white mb-4">Phân bổ trạng thái dự án ({totalProjects} tổng)</h2>
        <div className="flex flex-wrap gap-3">
          {Object.entries(statusCounts).map(([status, count]) => (
            <div key={status} className="flex items-center gap-2">
              <span className={`w-3 h-3 rounded-full ${statusColors[status] || "bg-gray-500"}`} />
              <span className="text-sm text-gray-300">
                {statusLabels[status] || status}: <span className="text-white font-medium">{count}</span>
              </span>
            </div>
          ))}
        </div>
        {totalProjects > 0 && (
          <div className="mt-3 flex h-3 rounded-full overflow-hidden bg-gray-700">
            {Object.entries(statusCounts).map(([status, count]) => (
              <div
                key={status}
                className={`${statusColors[status] || "bg-gray-500"}`}
                style={{ width: `${(count / totalProjects) * 100}%` }}
                title={`${statusLabels[status] || status}: ${count}`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Projects */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <h2 className="text-lg font-semibold text-white mb-4">Top dự án theo doanh thu</h2>
          {topProjects.length === 0 ? (
            <p className="text-gray-500 text-sm">Chưa có dữ liệu hiệu suất</p>
          ) : (
            <div className="space-y-3">
              {topProjects.map((p, i) => (
                <div key={p.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-gray-500 w-6">#{i + 1}</span>
                    <div>
                      <span className="text-sm text-white">{p.title || "Untitled"}</span>
                      <span className={`ml-2 text-xs px-1.5 py-0.5 rounded ${statusColors[p.status]} text-white`}>
                        {statusLabels[p.status] || p.status}
                      </span>
                    </div>
                  </div>
                  <span className="text-sm text-indigo-300 font-medium">
                    {p.totalRevenue.toLocaleString("vi-VN")}đ
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Category Performance */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <h2 className="text-lg font-semibold text-white mb-4">Hiệu suất theo ngành</h2>
          {categoryPerformance.length === 0 ? (
            <p className="text-gray-500 text-sm">Chưa có dữ liệu ngành</p>
          ) : (
            <div className="space-y-3">
              {categoryPerformance.map((c) => (
                <div key={c.code} className="flex items-center justify-between">
                  <div>
                    <span className="text-sm text-white">{c.categoryName}</span>
                    <span className="text-xs text-gray-500 ml-2">{c.projectCount} dự án</span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm text-gray-300">{c.totalViews.toLocaleString("vi-VN")} views</span>
                    <span className="text-xs text-gray-500 ml-2">{c.totalConversions} CV</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Projects */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-lg font-semibold text-white mb-4">Dự án gần đây</h2>
        {recentProjects.length === 0 ? (
          <p className="text-gray-500 text-sm">Chưa có dự án nào</p>
        ) : (
          <div className="space-y-2">
            {recentProjects.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2 border-b border-gray-700 last:border-0">
                <div className="flex items-center gap-3">
                  <span className="text-sm text-white">{p.title || "Untitled"}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded ${statusColors[p.status]} text-white`}>
                    {statusLabels[p.status] || p.status}
                  </span>
                </div>
                <span className="text-xs text-gray-500">{new Date(p.updated_at).toLocaleDateString("vi-VN")}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Experiments */}
      {activeExperiments.length > 0 && (
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <h2 className="text-lg font-semibold text-white mb-4">Thí nghiệm đang chạy</h2>
          <div className="space-y-2">
            {activeExperiments.map((e: any) => (
              <div key={e.id} className="flex items-center justify-between py-2">
                <span className="text-sm text-white">{e.experiment_name}</span>
                <span className="text-xs text-gray-500">{e.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
