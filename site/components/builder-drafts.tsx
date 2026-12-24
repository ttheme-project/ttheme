import { escapeHtml } from '@kitajs/html'
import { Trash2, Undo2 } from 'lucide'
import { Button } from '@/components/ui/button'
import { Empty, EmptyFace } from '@/components/ui/empty'
import { SearchField } from '@/components/ui/search-field'
import { TabsPanel } from '@/components/ui/tabs'
import type { DraftList } from '@/lib/builder-view'
import { Icon } from '@/lib/icons'
import { cn } from '@/lib/utils'
import { HEAD, ITEM } from './builder-start'
import { PaletteMark } from './palette-mark'

export function DraftRoom({ list }: { list: DraftList }) {
  const full = list.count >= list.most

  return (
    <span class={cn('font-mono text-xs tabular-nums', full ? 'text-warning' : 'text-muted-foreground')} safe>
      {full ? `${list.count} / ${list.most}, the oldest goes next` : `${list.count} / ${list.most}`}
    </span>
  )
}

export function DraftEntries({ list }: { list: DraftList }) {
  return (
    <>
      {list.deleted === null ? null : (
        <p class="flex h-8 items-center gap-2 pr-1 pl-2 text-xs text-muted-foreground">
          <span class="min-w-0 flex-1 truncate">
            Deleted{' '}
            <b class="font-display font-extrabold text-foreground" translate="no" safe>
              {list.deleted}
            </b>
          </span>
          <Button variant="ghost" size="xs" data-draft-undo>
            <Icon node={Undo2} />
            Undo
          </Button>
        </p>
      )}
      {list.groups.map((group) => (
        <section aria-label={group.title}>
          <p class={HEAD} safe>
            {group.title}
          </p>
          <ul class="grid">
            {group.drafts.map((draft) => (
              <li class="flex items-center gap-0.5">
                <button
                  type="button"
                  data-draft-open={draft.id}
                  aria-current={draft.current ? 'true' : undefined}
                  class={`lit ${ITEM} aria-[current=true]:bg-transparent aria-[current=true]:before:opacity-100`}
                >
                  <PaletteMark colors={draft.mark} />
                  <span class="min-w-0 flex-1 truncate font-display font-extrabold" translate="no" safe>
                    {draft.name}
                  </span>
                  <span class="flex-none text-xs text-muted-foreground in-[[aria-current]]:text-soft-foreground" safe>
                    {draft.current ? 'Editing' : draft.when}
                  </span>
                </button>
                {draft.current ? null : (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    data-draft-delete={draft.id}
                    class="flex-none text-faint-foreground hover:text-destructive"
                  >
                    <Icon node={Trash2} />
                    <span class="sr-only">
                      delete{' '}
                      <span translate="no" safe>
                        {draft.name}
                      </span>
                    </span>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {list.count === 0 ? (
        <Empty>No drafts in this browser</Empty>
      ) : list.groups.length === 0 ? (
        <Empty>
          {escapeHtml(`No draft matches “${list.query}”`)} <EmptyFace />
        </Empty>
      ) : null}
    </>
  )
}

export function DraftsPanel({ list }: { list: DraftList }) {
  return (
    <TabsPanel
      id="builder-drafts"
      aria-labelledby="builder-tab-drafts"
      data-panel-body="drafts"
      selected={false}
      class="pb-6"
    >
      <div class="flex h-11 items-center justify-between gap-2 border-b border-border px-pane">
        <span class="text-2xs font-bold tracking-caps text-muted-foreground uppercase">in this browser</span>
        <span data-drafts-room>
          <DraftRoom list={list} />
        </span>
      </div>
      <search class="px-pane pt-3" data-drafts-search hidden={list.count === 0}>
        <SearchField size="sm" data-draft-search aria-label="search the drafts" placeholder="Search the drafts" />
      </search>
      <div data-drafts-list class="px-3 app:pr-(--rim)">
        <DraftEntries list={list} />
      </div>
    </TabsPanel>
  )
}
