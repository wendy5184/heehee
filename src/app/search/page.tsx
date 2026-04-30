'use client'

import { useEffect, useState } from 'react'

interface Client {
  id: string
  name: string
  primaryDomain: string
}

interface RunResult {
  id: string
  keyword: string
  platform: string
  status: string
  hasClientMatch: boolean
  firstMatchRank: number | null
  resultCount?: number
  errorMessage?: string
}

export default function SearchPage() {
  const [clients, setClients] = useState<Client[]>([])
  const [clientId, setClientId] = useState('')
  const [keywords, setKeywords] = useState('')
  const [platforms, setPlatforms] = useState<string[]>(['google'])
  const [running, setRunning] = useState(false)
  const [results, setResults] = useState<RunResult[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/clients')
      .then((r) => r.json())
      .then((d: Client[]) => {
        setClients(d)
        if (d.length > 0) setClientId(d[0].id)
      })
  }, [])

  function togglePlatform(p: string) {
    setPlatforms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    )
  }

  async function handleSearch() {
    setError('')
    setResults(null)

    const kws = keywords
      .split(/[\n,]+/)
      .map((k) => k.trim())
      .filter(Boolean)

    if (!clientId) { setError('請選擇客戶'); return }
    if (!kws.length) { setError('請輸入至少一個關鍵字'); return }
    if (!platforms.length) { setError('請至少選擇一個平台'); return }

    setRunning(true)
    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, keywords: kws, platforms }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '查詢失敗')
      setResults(data.runs)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '查詢失敗')
    } finally {
      setRunning(false)
    }
  }

  const selectedClient = clients.find((c) => c.id === clientId)

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">執行查詢</h1>
        <p className="text-gray-500 mt-1">在 Google / Yahoo 搜尋客戶網站排名</p>
      </div>

      <div className="card space-y-5">
        {/* Client selector */}
        <div>
          <label className="label">選擇客戶 *</label>
          {clients.length === 0 ? (
            <p className="text-sm text-gray-400">
              尚無客戶，請先至{' '}
              <a href="/clients" className="text-blue-600 underline">
                客戶管理
              </a>{' '}
              新增。
            </p>
          ) : (
            <select
              className="input"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}（{c.primaryDomain}）
                </option>
              ))}
            </select>
          )}
          {selectedClient && (
            <p className="mt-1 text-xs text-gray-500">
              主要網域：{selectedClient.primaryDomain}
            </p>
          )}
        </div>

        {/* Keywords */}
        <div>
          <label className="label">關鍵字 *（每行一個，或逗號分隔）</label>
          <textarea
            className="input min-h-[100px] resize-y font-mono"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="SEO 公司&#10;網站設計台北&#10;行銷顧問"
            disabled={running}
          />
          <p className="text-xs text-gray-400 mt-1">
            共 {keywords.split(/[\n,]+/).filter((k) => k.trim()).length} 個關鍵字
          </p>
        </div>

        {/* Platforms */}
        <div>
          <label className="label">搜尋平台 *</label>
          <div className="flex gap-4">
            {['google', 'yahoo'].map((p) => (
              <label key={p} className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="rounded"
                  checked={platforms.includes(p)}
                  onChange={() => togglePlatform(p)}
                  disabled={running}
                />
                <span className="text-sm font-medium text-gray-700">
                  {p === 'google' ? 'Google' : 'Yahoo'}
                </span>
              </label>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-md bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <button
          className="btn-primary w-full justify-center py-2.5"
          onClick={handleSearch}
          disabled={running || !clientId}
        >
          {running ? (
            <span className="flex items-center gap-2">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              查詢中，請稍候…（Playwright 運行中）
            </span>
          ) : (
            '執行搜尋排名查詢'
          )}
        </button>
      </div>

      {/* Results */}
      {results && (
        <div className="card space-y-4">
          <h2 className="text-lg font-semibold">查詢結果摘要</h2>
          <div className="space-y-3">
            {results.map((r) => (
              <div
                key={r.id}
                className={`rounded-lg border p-4 ${
                  r.status === 'failed'
                    ? 'border-red-200 bg-red-50'
                    : r.hasClientMatch
                    ? 'border-green-200 bg-green-50'
                    : 'border-gray-200 bg-gray-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-medium text-gray-900">{r.keyword}</span>
                    <span className="ml-2 badge-blue">{r.platform.toUpperCase()}</span>
                  </div>
                  {r.status === 'completed' ? (
                    r.hasClientMatch ? (
                      <span className="badge-green">第 {r.firstMatchRank} 名</span>
                    ) : (
                      <span className="badge-gray">未命中</span>
                    )
                  ) : (
                    <span className="badge-red">失敗</span>
                  )}
                </div>
                {r.status === 'failed' && r.errorMessage && (
                  <p className="text-xs text-red-600 mt-2">{r.errorMessage}</p>
                )}
                {r.status === 'completed' && (
                  <p className="text-xs text-gray-500 mt-1">
                    {r.resultCount ?? 0} 筆自然結果
                  </p>
                )}
                {r.status === 'completed' && (
                  <a
                    href={`/history/${r.id}`}
                    className="text-blue-600 hover:underline text-xs mt-1 inline-block"
                  >
                    查看詳情 →
                  </a>
                )}
              </div>
            ))}
          </div>
          <a href="/history" className="text-blue-600 hover:underline text-sm">
            前往歷史紀錄 →
          </a>
        </div>
      )}
    </div>
  )
}
