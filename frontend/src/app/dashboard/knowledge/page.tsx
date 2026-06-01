'use client'

import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useDropzone } from 'react-dropzone'
import {
  Brain, Upload, FileText, Globe, Search, Plus, Trash2,
  CheckCircle, Clock, AlertCircle, File, Database, Zap
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import { api } from '@/lib/api'
import { toast } from 'sonner'

const SOURCE_ICONS: Record<string, any> = {
  pdf: FileText, docx: FileText, txt: FileText, url: Globe, manual: Database,
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  pending:    { label: 'Pending',    color: 'text-yellow-600', icon: Clock },
  processing: { label: 'Processing', color: 'text-blue-600',   icon: Clock },
  indexed:    { label: 'Indexed',    color: 'text-green-600',  icon: CheckCircle },
  failed:     { label: 'Failed',     color: 'text-red-600',    icon: AlertCircle },
}

export default function KnowledgePage() {
  const [selectedKB, setSelectedKB] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [searching, setSearching] = useState(false)
  const qc = useQueryClient()

  const { data: kbs = [], isLoading } = useQuery({
    queryKey: ['knowledge-bases'],
    queryFn: () => api.get('/knowledge/bases').then(r => r.data),
  })

  const { data: documents = [] } = useQuery({
    queryKey: ['kb-documents', selectedKB],
    queryFn: () => api.get(`/knowledge/bases/${selectedKB}/documents`).then(r => r.data),
    enabled: !!selectedKB,
  })

  const createKB = useMutation({
    mutationFn: (data: any) => api.post('/knowledge/bases', data).then(r => r.data),
    onSuccess: (kb) => {
      qc.invalidateQueries({ queryKey: ['knowledge-bases'] })
      setSelectedKB(kb.id)
      toast.success(`Knowledge base "${kb.name}" created!`)
    },
  })

  const handleSearch = async () => {
    if (!searchQuery.trim() || !selectedKB) return
    setSearching(true)
    try {
      const res = await api.post('/knowledge/search', {
        query: searchQuery,
        knowledge_base_id: selectedKB,
        top_k: 5,
        search_mode: 'hybrid',
      })
      setSearchResults(res.data.results || [])
    } catch {
      toast.error('Search failed')
    } finally {
      setSearching(false)
    }
  }

  if (isLoading) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Loading knowledge bases...</div>
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Knowledge Base</h1>
          <p className="text-muted-foreground text-sm mt-1">
            RAG-powered knowledge retrieval • Swahili + English
          </p>
        </div>
        <Button
          className="gap-2"
          onClick={() => createKB.mutate({ name: 'New Knowledge Base', description: 'AWA-CAS KB', languages: ['en', 'sw'] })}
          disabled={createKB.isPending}
        >
          <Plus className="w-4 h-4" />
          New Knowledge Base
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-lg">
                <Database className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{kbs.length}</p>
                <p className="text-sm text-muted-foreground">Knowledge Bases</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-50 dark:bg-green-900/30 rounded-lg">
                <FileText className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{kbs.reduce((a: number, k: any) => a + (k.total_documents || 0), 0)}</p>
                <p className="text-sm text-muted-foreground">Total Documents</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-50 dark:bg-purple-900/30 rounded-lg">
                <Brain className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{kbs.reduce((a: number, k: any) => a + (k.total_chunks || 0), 0)}</p>
                <p className="text-sm text-muted-foreground">Vector Chunks</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* KB List */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
            Knowledge Bases
          </h3>
          {kbs.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="p-6 text-center">
                <Brain className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No knowledge bases yet</p>
                <p className="text-xs text-muted-foreground mt-1">Create one to start uploading documents</p>
              </CardContent>
            </Card>
          ) : (
            kbs.map((kb: any) => (
              <button
                key={kb.id}
                onClick={() => setSelectedKB(kb.id)}
                className={`w-full text-left p-4 rounded-lg border transition-all ${
                  selectedKB === kb.id
                    ? 'border-primary bg-primary/5'
                    : 'hover:border-primary/50 hover:bg-accent/50'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Brain className={`w-4 h-4 ${selectedKB === kb.id ? 'text-primary' : 'text-muted-foreground'}`} />
                    <span className="font-medium text-sm">{kb.name}</span>
                  </div>
                  <Badge variant="secondary" className="text-xs">{kb.total_documents || 0} docs</Badge>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  {(kb.languages || ['en']).map((l: string) => (
                    <span key={l} className={`text-xs px-1.5 py-0.5 rounded font-medium
                      ${l === 'sw' ? 'bg-green-100 text-green-800' : l === 'en' ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'}`}>
                      {l}
                    </span>
                  ))}
                  <span className="text-xs text-muted-foreground ml-auto">{kb.total_chunks || 0} chunks</span>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Right Panel */}
        <div className="lg:col-span-2 space-y-4">
          {selectedKB ? (
            <Tabs defaultValue="documents">
              <TabsList>
                <TabsTrigger value="documents">Documents</TabsTrigger>
                <TabsTrigger value="upload">Upload</TabsTrigger>
                <TabsTrigger value="search">Test Search</TabsTrigger>
              </TabsList>

              <TabsContent value="documents">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Indexed Documents</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {documents.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground text-sm">
                        No documents yet. Upload your first document.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {documents.map((doc: any) => {
                          const Icon = SOURCE_ICONS[doc.source_type] || File
                          const status = STATUS_CONFIG[doc.status] || STATUS_CONFIG.pending
                          return (
                            <div key={doc.id} className="flex items-center justify-between p-3 rounded-lg border">
                              <div className="flex items-center gap-3">
                                <Icon className="w-4 h-4 text-muted-foreground" />
                                <div>
                                  <p className="text-sm font-medium">{doc.filename}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {doc.total_chunks} chunks • {doc.source_type}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <status.icon className={`w-4 h-4 ${status.color}`} />
                                <span className={`text-xs ${status.color}`}>{status.label}</span>
                                <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive hover:text-destructive">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="upload">
                <DocumentUpload kbId={selectedKB} />
              </TabsContent>

              <TabsContent value="search">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Test RAG Search</CardTitle>
                    <CardDescription>Search your knowledge base with a query</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex gap-2">
                      <Input
                        placeholder="Uliza swali / Ask a question..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleSearch()}
                      />
                      <Button onClick={handleSearch} disabled={searching}>
                        {searching ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Search className="w-4 h-4" />}
                      </Button>
                    </div>
                    {searchResults.length > 0 && (
                      <div className="space-y-3">
                        {searchResults.map((r: any, i: number) => (
                          <div key={i} className="p-3 rounded-lg bg-muted/50 border">
                            <div className="flex items-center justify-between mb-2">
                              <Badge variant="outline" className="text-xs">
                                {r.search_type || 'semantic'}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                Score: {(r.score * 100).toFixed(0)}%
                              </span>
                            </div>
                            <p className="text-sm">{r.text}</p>
                            {r.source && (
                              <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
                                <FileText className="w-3 h-3" />
                                {r.source}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          ) : (
            <Card className="border-dashed h-full">
              <CardContent className="flex flex-col items-center justify-center h-48">
                <Brain className="w-12 h-12 text-muted-foreground mb-3" />
                <p className="text-muted-foreground">Select a knowledge base to manage documents</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function DocumentUpload({ kbId }: { kbId: string }) {
  const [uploading, setUploading] = useState(false)
  const [urlInput, setUrlInput] = useState('')
  const qc = useQueryClient()

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (!acceptedFiles.length) return
    setUploading(true)
    const formData = new FormData()
    formData.append('file', acceptedFiles[0])
    try {
      await api.post(`/knowledge/bases/${kbId}/documents/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      qc.invalidateQueries({ queryKey: ['kb-documents', kbId] })
      qc.invalidateQueries({ queryKey: ['knowledge-bases'] })
      toast.success(`Document uploaded and processing started`)
    } catch {
      toast.error('Upload failed')
    } finally {
      setUploading(false)
    }
  }, [kbId, qc])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'], 'text/plain': ['.txt'] },
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024, // 50MB
  })

  const handleUrlUpload = async () => {
    if (!urlInput.trim()) return
    setUploading(true)
    try {
      await api.post(`/knowledge/bases/${kbId}/documents/url`, { url: urlInput })
      qc.invalidateQueries({ queryKey: ['kb-documents', kbId] })
      setUrlInput('')
      toast.success('URL content is being indexed...')
    } catch {
      toast.error('URL indexing failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Upload Documents</CardTitle>
        <CardDescription>PDF, DOCX, TXT files or websites</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* File Drop */}
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
            isDragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
          }`}
        >
          <input {...getInputProps()} />
          {uploading ? (
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
              <p className="text-sm text-muted-foreground">Uploading & indexing...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <Upload className="w-10 h-10 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">
                  {isDragActive ? 'Drop here!' : 'Drag & drop or click to upload'}
                </p>
                <p className="text-xs text-muted-foreground mt-1">PDF, DOCX, TXT up to 50MB</p>
              </div>
            </div>
          )}
        </div>

        {/* URL input */}
        <div className="space-y-2">
          <p className="text-sm font-medium">Index a Website</p>
          <div className="flex gap-2">
            <Input
              placeholder="https://example.com/page"
              value={urlInput}
              onChange={e => setUrlInput(e.target.value)}
            />
            <Button onClick={handleUrlUpload} disabled={uploading || !urlInput.trim()} variant="outline">
              <Globe className="w-4 h-4 mr-1.5" />
              Index
            </Button>
          </div>
        </div>

        {/* Supported formats */}
        <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
          <p className="text-xs font-medium text-blue-800 dark:text-blue-300 mb-2">
            Tanzania Localization Features
          </p>
          <div className="grid grid-cols-2 gap-1">
            {[
              '✓ Swahili document support',
              '✓ Multilingual embeddings',
              '✓ Hybrid search (FAISS + ES)',
              '✓ Auto-language detection',
            ].map(f => <p key={f} className="text-xs text-blue-700 dark:text-blue-300">{f}</p>)}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
