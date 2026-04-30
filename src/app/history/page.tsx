'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'

interface Run {
  id: string
  keyword: string
  platform: string
  status: string
  hasClientMatch: boolean
  firstMatchRank: number | null
  searchedAt: string
  errorMessage: string | null
  client: { name: string; primaryDomain: string }
}

interface RunsResponse {
  runs: Run[]
  total: number
  page: number
  limit: number
}

export default function HistoryPage() {
  const [data, setData] = useState<RunsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [filterPlatform, setFilterPlatform] = useState('')
  const LIMIT = 20

  const fetchRuns = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams({
      page: String(page),
      limit: String(LIMIT),
      ...(filterPlatform ? { platform: filterPlatform } : {}),
    })
    fetch(`/api/runs?${params}`)
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [page, filterPlatform])

  useEffect(() => { fetchRuns() }, [fetchRuns])

  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">歷史紀錄</h1>
        <p className="text-gray-500 mt-1">所有搜尋排名查詢紀錄</p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <select
          className="input w-40"
          value={filterPlatform}
          onChange={(e) => { setFilterPlatform(e.target.value); setPage(1) }}
        >
          <option value="">全部平台</option>
          <option value="google">Google</option>
          <option value="yahoo">Yahoo</option>
        </select>
        <span className="text-sm text-gray-500">
          共 {data?.total ?? 0} 筆
        </span>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-gray-400 py-10 text-center">載入中…</div>
      ) : !data?.runs.length ? (
        <div className="card text-center py-12 text-gray-400">
          <p>尚無查詢紀錄</p>
          <Link href="/search" className="text-blue-600 underline text-sm mt-2 inline-block">
            執行第一筆查詢
          </Link>
        </div>
      ) : (
        <>
          <div className="card p-0 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">客戶</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">關鍵字</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">平台</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">狀態</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">命中排名</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600">查詢時間</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.runs.map((run) => (
                  <tr key={run.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{run.client.name}</td>
                    <td className="px-4 py-3 text-gray-700">{run.keyword}</td>
                    <td className="px-4 py-3">
                      <span className="badge-blue">{run.platform.toUpperCase()}</span>
                    </td>
                    <td className="px-4 py-3">
                      {run.status === 'completed' ? (
                        <span className="badge-green">完成</span>
                      ) : run.status === 'failed' ? (
                        <span className="badge-red">失敗</span>
                      ) : run.status === 'running' ? (
                        <span className="badge-blue">進行中</span>
                      ) : (
                        <span className="badge-gray">{run.status}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {run.hasClientMatch ? (
                        <span className="badge-green">第 {run.firstMatchRank} 名</span>
                      ) : run.status === 'completed' ? (
                        <span className="text-gray-400 text-xs">未命中</span>
                      ) : run.errorMessage ? (
                        <span className="text-red-400 text-xs truncate max-w-[120px] inline-block" title={run.errorMessage}>
                          {run.errorMessage.slice(0, 30)}…
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                      {new Date(run.searchedAt).toLocaleString('zh-TW')}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/history/${run.id}`}
                        className="text-blue-600 hover:underline text-xs"
                      >
                        詳情
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <button
                className="btn-secondary px-3 py-1 text-xs"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                上一頁
              </button>
              <span className="text-sm text-gray-600">
                第 {page} / {totalPages} 頁
              </span>
              <button
                className="btn-secondary px-3 py-1 text-xs"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                下一頁
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
