'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

interface DashboardData {
  totalRuns: number
  todayRuns: number
  totalMatches: number
  todayMatches: number
  clientCount: number
  recentRuns: Array<{
    id: string
    keyword: string
    platform: string
    status: string
    hasClientMatch: boolean
    firstMatchRank: number | null
    searchedAt: string
    client: { name: string }
  }>
}

function StatCard({
  label,
  value,
  sub,
  color = 'blue',
}: {
  label: string
  value: number
  sub?: string
  color?: string
}) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 border-blue-200 text-blue-700',
    green: 'bg-green-50 border-green-200 text-green-700',
    purple: 'bg-purple-50 border-purple-200 text-purple-700',
    orange: 'bg-orange-50 border-orange-200 text-orange-700',
  }
  return (
    <div className={`card border ${colors[color]}`}>
      <div className="text-3xl font-bold">{value}</div>
      <div className="text-sm font-medium mt-1">{label}</div>
      {sub && <div className="text-xs text-gray-500 mt-0.5">{sub}</div>}
    </div>
  )
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  if (loading) {
    return <div className="text-gray-400 py-20 text-center">載入中…</div>
  }

  if (!data) {
    return <div className="text-red-500 py-20 text-center">無法載入 Dashboard 資料</div>
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 mt-1">搜尋排名監測總覽</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="今日查詢" value={data.todayRuns} sub="次" color="blue" />
        <StatCard label="今日命中" value={data.todayMatches} sub="次" color="green" />
        <StatCard label="累計查詢" value={data.totalRuns} sub="次" color="purple" />
        <StatCard label="客戶數量" value={data.clientCount} sub="個" color="orange" />
      </div>

      {/* Quick actions */}
      <div className="flex gap-3">
        <Link href="/search" className="btn-primary">
          ＋ 執行新查詢
        </Link>
        <Link href="/clients" className="btn-secondary">
          管理客戶
        </Link>
      </div>

      {/* Recent runs */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">最近查詢紀錄</h2>
        {data.recentRuns.length === 0 ? (
          <p className="text-gray-400 text-sm">尚無查詢紀錄。<Link href="/search" className="text-blue-600 underline">立即執行第一筆查詢</Link></p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b border-gray-200">
                  <th className="pb-2 font-medium text-gray-600">客戶</th>
                  <th className="pb-2 font-medium text-gray-600">關鍵字</th>
                  <th className="pb-2 font-medium text-gray-600">平台</th>
                  <th className="pb-2 font-medium text-gray-600">狀態</th>
                  <th className="pb-2 font-medium text-gray-600">命中排名</th>
                  <th className="pb-2 font-medium text-gray-600">時間</th>
                  <th className="pb-2 font-medium text-gray-600"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.recentRuns.map((run) => (
                  <tr key={run.id} className="hover:bg-gray-50">
                    <td className="py-2 font-medium">{run.client.name}</td>
                    <td className="py-2 text-gray-700">{run.keyword}</td>
                    <td className="py-2">
                      <span className="badge-blue">{run.platform.toUpperCase()}</span>
                    </td>
                    <td className="py-2">
                      {run.status === 'completed' ? (
                        <span className="badge-green">完成</span>
                      ) : run.status === 'failed' ? (
                        <span className="badge-red">失敗</span>
                      ) : (
                        <span className="badge-gray">{run.status}</span>
                      )}
                    </td>
                    <td className="py-2">
                      {run.hasClientMatch ? (
                        <span className="badge-green">第 {run.firstMatchRank} 名</span>
                      ) : (
                        <span className="text-gray-400">未命中</span>
                      )}
                    </td>
                    <td className="py-2 text-gray-500">
                      {new Date(run.searchedAt).toLocaleString('zh-TW')}
                    </td>
                    <td className="py-2">
                      <Link href={`/history/${run.id}`} className="text-blue-600 hover:underline text-xs">
                        詳情
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
