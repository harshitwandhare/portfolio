import { describe, expect, it } from 'vitest'

import { mergedPrCount, metrics, openSource, summary } from './profile'

/**
 * The merged pull request count is written in four places: the summary, the
 * stat, the link beside the stat, and the metadata description in app/layout.
 * On 2026-12-07 the stat said 45 and the link under it still said "See all 41",
 * because the count had been bumped by hand in three of the four. A reader saw
 * both numbers at once, a foot apart.
 *
 * So the numbers get checked against the data rather than against each other's
 * good intentions. The per-repo rows are the source of truth: they are the part
 * a stranger can click through and verify.
 */

/** Rows that are a re-land of another pull request, not a second piece of work. */
const BACKPORT = 'v1 backport'

const merged = openSource.repos.flatMap((r) => r.merged)
const honest = merged.filter((p) => p.tag !== BACKPORT).length

describe('the merged pull request count', () => {
  it('is the same number everywhere a reader can see it', () => {
    const stat = metrics.find((s) => s.label.includes('merged into AWS'))
    expect(stat, 'the merged-PRs stat').toBeDefined()
    expect(stat!.value).toBe(String(honest))
    expect(stat!.note).toContain(String(honest))
    expect(summary).toContain(`${honest} pull requests merged`)
    expect(mergedPrCount, 'the count the page renders inline').toBe(honest)
  })

  it('counts a re-land once, and says so where it is listed', () => {
    const backports = merged.filter((p) => p.tag === BACKPORT)
    // There is one: adk-go 1488 carries 1394 onto the v1 branch. If a second
    // ever appears the subtotal below needs re-deriving by hand, so fail here
    // rather than quietly changing what the page claims.
    expect(backports).toHaveLength(1)
    expect(merged.length - backports.length).toBe(honest)
  })

  it('has the agent-framework subtotal add up', () => {
    // 38 of 45, the pair the resumes and the page both state. The three agent
    // frameworks are the AWS orchestrator, Google's ADK and the A2A client.
    const AGENT = [
      'awslabs/cli-agent-orchestrator',
      'google/adk-go',
      'a2aproject/a2a-js',
    ]
    const agent = openSource.repos
      .filter((r) => AGENT.includes(r.repo))
      .flatMap((r) => r.merged)
      .filter((p) => p.tag !== BACKPORT).length
    expect(agent).toBe(38)
    // The remainder has to be the other three repositories, nothing stray.
    expect(honest - agent).toBe(7)
  })

  it('lists no pull request twice', () => {
    const seen = openSource.repos.flatMap((r) =>
      r.merged.map((p) => `${r.repo}#${p.number}`),
    )
    expect(new Set(seen).size).toBe(seen.length)
  })

  it('keeps the open list out of the merged list', () => {
    const mergedUrls = new Set(merged.map((p) => p.url))
    for (const row of openSource.open) {
      expect(mergedUrls.has(row.url), `${row.url} is in both lists`).toBe(false)
    }
  })

  it('dates every merge, in order, and never in the future', () => {
    const today = new Date().toISOString().slice(0, 10)
    for (const repo of openSource.repos) {
      for (const pr of repo.merged) {
        expect(pr.merged, `${repo.repo}#${pr.number}`).toMatch(
          /^\d{4}-\d{2}-\d{2}$/,
        )
        expect(
          pr.merged <= today,
          `${repo.repo}#${pr.number} is dated in the future`,
        ).toBe(true)
      }
    }
  })
})

describe('what the page must never claim', () => {
  const everything = JSON.stringify({ openSource, metrics, summary })

  it('never puts a customer or a client next to the Yosemite work', () => {
    // The requirements interviews are his and are fine to claim. What never
    // existed is a paying customer, so that wording is what misleads.
    expect(everything).not.toMatch(/customer interview|client interview/i)
  })

  it('never calls the reference manual Merck Healthlink', () => {
    // The source class is misnamed MerckHealthlinkClient. The product is the
    // MSD, or Merck, Veterinary Manual.
    expect(everything).not.toMatch(/healthlink/i)
  })
})
