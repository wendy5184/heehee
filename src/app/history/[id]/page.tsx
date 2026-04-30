'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'

interface SearchResult {
  id: string
  rank: number
  title: string
  url: string
  domain: string
  resultType: string
  isAd: boolean
  isClientMatch: boolean
  rawText: string | null
}

interface RunDetail {
  id: string
  keyword: string
  platform: string
  status: string
  hasClientMatch: boolean
  firstMatchRank: number | null
  screenshotPath: string | null
  annotatedScreenshotPath: string | null
  csvPath: string | null
  rawJsonPath: string | null
  pdfPath: string | null
  errorMessage: string | null
  searchedAt: string
  driveScreenshotUrl: string | null
  driveReportFolderId: string | null
  client: { name: string; primaryDomain: string }
  results: SearchResult[]
}

function DownloadBtn({
  runId,
  type,
  label,
  available,
}: {
  runId: string
  type: string
  label: string
  available: boolean
}) {
  if (!available) return null
  return (
    <a
      href={`/api/runs/${runId}/download?type=${type}`}
      className="btn-secondary text-xs"
      download
    >
      ↓ {label}
    </a>
  )
}

export default function RunDetailPage() {
  const params = useParams<{ id: string }>()
  const [run, setRun] = useState<RunDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!params.id) return
    fetch(`/api/runs/${params.id}`)
      .then((r) => r.json())
      .then((d) => { setRun(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [params.id])

  if (loading) return <div className="text-gray-400 py-20 text-center">載入中…</div>
  if (!run) return <div className="text-red-500 py-20 text-center">找不到此紀錄</div>

  const organicResults = run.results.filter((r) => !r.isAd)
  const adResults = run.results.filter((r) => r.isAd)

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Breadcrumb */}
      <div className="text-sm text-gray-500">
        <Link href="/history" className="hover:text-blue-600">歷史紀錄</Link>
        {' / '}
        <span className="text-gray-800">{run.keyword}</span>
      </div>

      {/* Header */}
      <div className="card">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{run.keyword}</h1>
            <div className="flex items-center gap-2 mt-1">
              <span className="badge-blue">{run.platform.toUpperCase()}</span>
              {run.status === 'completed' ? (
                <span className="badge-green">完成</span>
              ) : run.status === 'failed' ? (
                <span className="badge-red">失敗</span>
              ) : (
                <span className="badge-gray">{run.status}</span>
              )}
            </div>
          </div>
          {run.hasClientMatch ? (
            <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-2 text-center">
              <div className="text-2xl font-bold text-green-700">第 {run.firstMatchRank} 名</div>
              <div className="text-xs text-green-600 mt-0.5">客戶網站命中</div>
            </div>
          ) : (
            <div className="bg-gray-50 border border-gray-200 rounded-lg px-4 py-2 text-center">
              <div className="text-lg font-bold text-gray-400">未命中</div>
              <div className="text-xs text-gray-400 mt-0.5">前 10 名無客戶網站</div>
            </div>
          )}
        </div>

        {/* Meta */}
        <dl className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4 text-sm">
          <div>
            <dt className="text-gray-500">客戶</dt>
            <dd className="font-medium">{run.client.name}</dd>
          </div>
          <div>
            <dt className="text-gray-500">主要網域</dt>
            <dd className="font-mono text-xs">{run.client.primaryDomain}</dd>
          </div>
          <div>
            <dt className="text-gray-500">查詢時間</dt>
            <dd>{new Date(run.searchedAt).toLocaleString('zh-TW')}</dd>
          </div>
          <div>
            <dt className="text-gray-500">自然結果數</dt>
            <dd>{organicResults.length} 筆</dd>
          </div>
        </dl>

        {run.errorMessage && (
          <div className="mt-3 rounded bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            錯誤：{run.errorMessage}
          </div>
        )}

        {/* Downloads */}
        <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-gray-100">
          <span className="text-sm text-gray-500 self-center mr-1">下載：</span>
          <DownloadBtn runId={run.id} type="screenshot" label="截圖" available={!!run.screenshotPath} />
          <DownloadBtn runId={run.id} type="annotated" label="標註截圖" available={!!run.annotatedScreenshotPath} />
          <DownloadBtn runId={run.id} type="csv" label="CSV" available={!!run.csvPath} />
          <DownloadBtn runId={run.id} type="json" label="JSON" available={!!run.rawJsonPath} />
          <DownloadBtn runId={run.id} type="pdf" label="PDF 報告" available={!!run.pdfPath} />
          {run.driveScreenshotUrl && (
            <a href={run.driveScreenshotUrl} target="_blank" rel="noopener" className="btn-secondary text-xs">
              Google Drive ↗
            </a>
          )}
        </div>
      </div>

      {/* Screenshot preview */}
      {(run.annotatedScreenshotPath || run.screenshotPath) && (
        <div className="card">
          <h2 className="text-base font-semibold mb-3">
            {run.annotatedScreenshotPath ? '標註截圖（有命中標記）' : '搜尋結果截圖'}
          </h2>
          <img
            src={`/api/runs/${run.id}/download?type=${run.annotatedScreenshotPath ? 'annotated' : 'screenshot'}`}
            alt="搜尋結果截圖"
            className="rounded border border-gray-200 w-full"
          />
        </div>
      )}

      {/* Results table */}
      {organicResults.length > 0 && (
        <div className="card">
          <h2 className="text-base font-semibold mb-4">自然搜尋結果（前 10 名）</h2>
          <div className="space-y-2">
            {organicResults.map((r) => (
              <div
                key={r.id}
                className={`flex items-start gap-3 rounded-lg border p-3 ${
                  r.isClientMatch
                    ? 'border-green-300 bg-green-50'
                    : 'border-gray-100 bg-gray-50'
                }`}
              >
                <span
                  className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold ${
                    r.isClientMatch ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {r.rank}
                </span>
                <div className="min-w-0">
                  <div className="font-medium text-sm text-gray-900 truncate">{r.title}</div>
                  <div className="text-xs text-gray-500 truncate">{r.url}</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs font-mono text-gray-400">{r.domain}</span>
                    {r.isClientMatch && (
                      <span className="badge-green">★ 客戶網站</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ad results (collapsed) */}
      {adResults.length > 0 && (
        <details className="card">
          <summary className="cursor-pointer text-sm text-gray-500 select-none">
            廣告結果（{adResults.length} 筆，已排除在排名外）
          </summary>
          <div className="mt-3 space-y-1">
            {adResults.map((r) => (
              <div key={r.id} className="text-xs text-gray-400 py-1 border-b border-gray-100 last:border-0">
                <span className="badge-red mr-2">廣告</span>
                {r.title} — {r.domain}
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
