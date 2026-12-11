'use client'

import { Heart, ExternalLink } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/hooks/use-toast'
import { useClubStore } from '@/store/clubStore'
import { byNew, day, safeLink } from '@/lib/club/format'
import { Empty, Field, PageHeader, readForm, useHydrated } from '@/components/club/shared'

export default function ShowcasePage() {
  const hydrated = useHydrated()
  const club = useClubStore()
  if (!hydrated) return null
  const me = club.me()
  const posts = byNew(club.posts.filter(p => !p.hidden))

  function share(e: React.FormEvent<HTMLFormElement>) {
    const { get, reset } = readForm(e)
    if (!get('title') || !get('desc')) return
    const link = get('link')
    if (link && !safeLink(link)) {
      toast({ title: 'Use a link that starts with https://' })
      return
    }
    club.sharePost({ title: get('title'), tool: get('tool'), desc: get('desc'), link })
    reset()
    toast({ title: 'Posted to the showcase' })
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Showcase" description="Work members have made with AI." />
      <Card>
        <CardHeader><CardTitle className="text-base">Share your work</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={share} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title *" htmlFor="p-t"><Input id="p-t" name="title" required maxLength={100} /></Field>
              <Field label="AI tool used" htmlFor="p-tool">
                <Input id="p-tool" name="tool" maxLength={40} placeholder="Claude, Canva AI, n8n..." />
              </Field>
            </div>
            <Field label="What did you make? *" htmlFor="p-d"><Textarea id="p-d" name="desc" required maxLength={600} /></Field>
            <Field label="Link (https)" htmlFor="p-l"><Input id="p-l" name="link" type="url" maxLength={300} placeholder="https://" /></Field>
            <Button type="submit">Post to showcase</Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {posts.map(p => {
          const liked = p.likes.includes(me.id)
          const href = safeLink(p.link)
          return (
            <Card key={p.id}>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{p.title}</p>
                  {p.tool && <Badge variant="outline">{p.tool}</Badge>}
                </div>
                <p className="text-sm text-muted-foreground">{p.desc}</p>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{p.memberName} · {day(p.created)}</span>
                  <div className="flex items-center gap-3">
                    {href && <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary font-medium">View <ExternalLink className="w-3 h-3" /></a>}
                    <Button
                      variant="ghost" size="sm" className="h-7 gap-1"
                      aria-pressed={liked}
                      onClick={() => club.toggleLike(p.id)}
                    >
                      <Heart className={liked ? 'w-3.5 h-3.5 fill-red-500 text-red-500' : 'w-3.5 h-3.5'} />
                      {p.likes.length}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
      {posts.length === 0 && <Empty>Nothing posted yet.</Empty>}
    </div>
  )
}
