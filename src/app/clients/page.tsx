'use client'

import { useEffect, useState } from 'react'

interface Client {
  id: string
  name: string
  primaryDomain: string
  allowedDomains: string
  note: string | null
  createdAt: string
  _count?: { searchRuns: number }
}

interface FormState {
  name: string
  primaryDomain: string
  allowedDomains: string
  note: string
}

const emptyForm: FormState = { name: '', primaryDomain: '', allowedDomains: '', note: '' }

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const fetchClients = () =>
    fetch('/api/clients')
      .then((r) => r.json())
      .then((d) => { setClients(d); setLoading(false) })

  useEffect(() => { fetchClients() }, [])

  function openCreate() {
    setEditingId(null)
    setForm(emptyForm)
    setError('')
    setShowForm(true)
  }

  function openEdit(c: Client) {
    setEditingId(c.id)
    setForm({
      name: c.name,
      primaryDomain: c.primaryDomain,
      allowedDomains: JSON.parse(c.allowedDomains || '[]').join('\n'),
      note: c.note || '',
    })
    setError('')
    setShowForm(true)
  }

  async function handleSave() {
    setError('')
    if (!form.name.trim() || !form.primaryDomain.trim()) {
      setError('名稱和主要網域為必填')
      return
    }
    setSaving(true)
    try {
      const allowedDomains = form.allowedDomains
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean)

      const url = editingId ? `/api/clients/${editingId}` : '/api/clients'
      const method = editingId ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, allowedDomains }),
      })
      if (!res.ok) throw new Error((await res.json()).error)
      setShowForm(false)
      fetchClients()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '儲存失敗')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`確定刪除客戶「${name}」及其所有查詢紀錄？`)) return
    await fetch(`/api/clients/${id}`, { method: 'DELETE' })
    fetchClients()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">客戶管理</h1>
          <p className="text-gray-500 mt-1">管理受監測的客戶資料</p>
        </div>
        <button className="btn-primary" onClick={openCreate}>
          ＋ 新增客戶
        </button>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md">
            <h2 className="text-lg font-semibold mb-4">
              {editingId ? '編輯客戶' : '新增客戶'}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="label">客戶名稱 *</label>
                <input
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="例：ABC 公司"
                />
              </div>
              <div>
                <label className="label">主要網域 *</label>
                <input
                  className="input"
                  value={form.primaryDomain}
                  onChange={(e) => setForm({ ...form, primaryDomain: e.target.value })}
                  placeholder="例：example.com"
                />
              </div>
              <div>
                <label className="label">允許的額外網域（每行或逗號分隔）</label>
                <textarea
                  className="input min-h-[80px] resize-y"
                  value={form.allowedDomains}
                  onChange={(e) => setForm({ ...form, allowedDomains: e.target.value })}
                  placeholder="shop.example.com&#10;blog.example.com"
                />
              </div>
              <div>
                <label className="label">備註</label>
                <input
                  className="input"
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder="選填"
                />
              </div>
              {error && <p className="text-red-600 text-sm">{error}</p>}
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button className="btn-secondary" onClick={() => setShowForm(false)}>
                取消
              </button>
              <button className="btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? '儲存中…' : '儲存'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clients table */}
      {loading ? (
        <div className="text-gray-400 py-10 text-center">載入中…</div>
      ) : clients.length === 0 ? (
        <div className="card text-center py-12 text-gray-400">
          <p className="text-lg mb-2">尚無客戶資料</p>
          <p className="text-sm">點擊「新增客戶」開始建立</p>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-gray-600">客戶名稱</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600">主要網域</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600">額外網域</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600">查詢次數</th>
                <th className="px-4 py-3 text-left font-medium text-gray-600">備註</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {clients.map((c) => {
                const extraDomains: string[] = JSON.parse(c.allowedDomains || '[]')
                return (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium">{c.name}</td>
                    <td className="px-4 py-3 text-gray-600 font-mono text-xs">{c.primaryDomain}</td>
                    <td className="px-4 py-3">
                      {extraDomains.length > 0 ? (
                        <span className="text-xs text-gray-500">{extraDomains.join(', ')}</span>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{c._count?.searchRuns ?? 0}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs max-w-[160px] truncate">
                      {c.note || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 justify-end">
                        <button
                          className="btn-secondary text-xs px-2 py-1"
                          onClick={() => openEdit(c)}
                        >
                          編輯
                        </button>
                        <button
                          className="btn-danger text-xs px-2 py-1"
                          onClick={() => handleDelete(c.id, c.name)}
                        >
                          刪除
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
