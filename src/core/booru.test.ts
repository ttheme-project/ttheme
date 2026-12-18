import { spyOn } from 'bun:test'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchBytes, fetchLent, fetchPosts, redirected, retryAfter } from '../pictures/booru-net.ts'
import { parseCount, parseCounts, parseDanbooru, parseMoebooru, parseSuggestions, parseTagList } from './booru-parse.ts'
import { cutoutMap, hostMap, originHost, SITES } from './booru-sites.ts'
import { DANBOORU_ACCOUNT, type Site } from './booru-terms.ts'
import {
  blockSet,
  exposed,
  hidden,
  kindSet,
  lend,
  lentUrl,
  mates,
  narrowOf,
  parseLent,
  parseRelated,
  pickedNames,
  postRef,
  rated,
  ratingSet,
  rendition,
  siteSet,
  sourcePage,
  tagList,
  tagsOf,
} from './booru.ts'

const { preconnect } = fetch

const site = (key: string) => SITES.find((s) => s.key === key) as Site
const [dan, kona, yande] = [site('danbooru'), site('konachan'), site('yande')]

test('only the ratings a site calls safe pass, each site read in its own vocabulary', () => {
  assert.equal(rated(dan, { rating: 'g' }), true)
  assert.equal(rated(dan, { rating: 's' }), false, 'danbooru s means sensitive, not safe')
  assert.equal(rated(yande, { rating: 's' }), true, 'moebooru s means safe')
})

test('each ticked rating lets through what that site calls by that name, and only that', () => {
  const moe = yande
  assert.equal(rated(moe, { rating: 'q' }, ['questionable']), true)
  assert.equal(rated(moe, { rating: 's' }, ['questionable']), false, 'questionable alone leaves safe out')
  assert.equal(rated(moe, { rating: 'e' }, ['safe', 'questionable']), false)
  assert.equal(rated(moe, { rating: 'e' }, ['safe', 'explicit']), true)
  assert.equal(rated(dan, { rating: 's' }, ['questionable']), true)
  assert.equal(rated(dan, { rating: 'e' }, ['questionable']), false)
})

test('nudity and underwear are blocked apart, in every site spelling', () => {
  const tags = ['orla_(starfall)', 'pantsu', 'naked', 'swimsuit']
  assert.deepEqual(exposed({ tags }), ['pantsu', 'naked'])
  assert.deepEqual(exposed({ tags }, ['underwear']), ['pantsu'])
  assert.deepEqual(exposed({ tags }, ['nudity']), ['naked'])
  assert.deepEqual(exposed({ tags }, []), [])
})

test('the rating a site asks for in the query follows the ticked set, where the site takes one', () => {
  const moe = yande
  assert.deepEqual(
    [
      moe.rate(['safe']),
      moe.rate(['questionable']),
      moe.rate(['explicit']),
      moe.rate(['safe', 'questionable']),
      moe.rate(['safe', 'explicit']),
      moe.rate(['questionable', 'explicit']),
      moe.rate(['safe', 'questionable', 'explicit']),
    ],
    ['rating:s', 'rating:q', 'rating:e', '-rating:e', '-rating:q', '-rating:s', ''],
  )
  assert.deepEqual(
    [
      dan.rate(['safe']),
      dan.rate(['questionable']),
      dan.rate(['questionable', 'explicit']),
      dan.rate(['safe', 'questionable', 'explicit']),
    ],
    ['rating:g', 'rating:s,q', 'rating:s,q,e', ''],
  )
})

test('a rating does not count against a tag budget, since danbooru lets it through free', () => {
  assert.equal(tagsOf('orla_(starfall) transparent_background rating:s,q,e'), 2)
  assert.equal(tagsOf('orla_(starfall) order:score'), 2)
})

test('the advanced filters ask each site in its own terms, and danbooru takes them free of its tag budget', () => {
  const all = { score: 10, size: 1080, png: true }
  assert.deepEqual(dan.narrow(all), ['score:>=10', 'width:>=1080', 'height:>=1080', 'filetype:png'])
  assert.deepEqual(yande.narrow(all), ['score:>=10', 'width:>=1080', 'height:>=1080'], 'moebooru tells png by the file')
  assert.deepEqual(dan.narrow({ score: 0, size: 0, png: false }), [])
  assert.equal(tagsOf(`orla_(starfall) transparent_background ${dan.narrow(all).join(' ')} rating:g`), 2)
  assert.equal(tagsOf('orla_(starfall) transparent_background order:score'), 3, 'an order still counts')
})

test('typed hide tags read as one lowercase list, commas or spaces, a leading minus dropped', () => {
  assert.deepEqual(tagList('Cosplay, multiple_girls  -ai-generated cosplay'), [
    'cosplay',
    'multiple_girls',
    'ai-generated',
  ])
  assert.deepEqual(tagList(undefined), [])
})

test('hidden kinds are told by tag, in every site spelling, and none hides nothing', () => {
  const post = { tags: ['pip_(starfall)', 'comic', 'line_art', 'solo'] }
  assert.deepEqual(hidden(post, ['comic', 'sketch']), ['comic', 'line_art'])
  assert.deepEqual(hidden(post, ['chibi']), [])
  assert.deepEqual(hidden(post, []), [])
})

test('the advanced settings read back with their defaults: every site, nothing hidden, no filter', () => {
  assert.deepEqual(siteSet(undefined), ['danbooru', 'konachan', 'yande.re'])
  assert.deepEqual(siteSet('yande.re bogus'), ['yande.re'])
  assert.deepEqual(kindSet(undefined), [])
  assert.deepEqual(kindSet('none'), [])
  assert.deepEqual(kindSet('chibi comic'), ['comic', 'chibi'])
  assert.deepEqual(narrowOf('off', 'off', 'off'), { score: 0, size: 0, png: false })
  assert.deepEqual(narrowOf('50', '1800', 'on'), { score: 50, size: 1800, png: true })
})

test('the settings read back as ticked sets, falling to the safe default when nothing valid is named', () => {
  assert.deepEqual(ratingSet(undefined), ['safe'])
  assert.deepEqual(ratingSet('all'), ['safe'])
  assert.deepEqual(ratingSet('explicit safe'), ['safe', 'explicit'])
  assert.deepEqual(blockSet(''), ['nudity', 'underwear'])
  assert.deepEqual(blockSet('underwear'), ['underwear'])
  assert.deepEqual(blockSet('none'), [])
})

test('cutout tags are named per site, a site left empty asks for none, and unnamed sites keep their own', () => {
  assert.deepEqual(
    [...cutoutMap('konachan=transparent,vector yande=transparent_png danbooru= bogus')],
    [
      ['konachan', ['transparent', 'vector']],
      ['yande', ['transparent_png']],
      ['danbooru', []],
    ],
  )
  assert.deepEqual(
    SITES.map((site) => site.cutouts),
    ['transparent_background', '~transparent ~vector', 'transparent_png', 'transparent_background'],
  )
})

test('a host override moves a site without renaming it, and only over https', () => {
  assert.deepEqual([...hostMap('konachan=https://konachan.com')], [['konachan', 'https://konachan.com']])
  assert.deepEqual([...hostMap('a=https://x.test, b=https://y.test')].length, 2)
  assert.deepEqual([...hostMap('konachan=http://konachan.com')], [])
  assert.deepEqual([...hostMap('nonsense')], [])
  assert.deepEqual([...hostMap(undefined)], [])
})

test('a post over the pixel cap is fetched as the largest smaller copy the site keeps, or not at all', () => {
  const [big, small] = parseMoebooru(
    JSON.stringify([
      {
        id: 1200001,
        width: 9450,
        height: 9450,
        file_url: 'https://files.yande.re/image/a/1200001.png',
        file_ext: 'png',
        jpeg_url: 'https://files.yande.re/jpeg/a/1200001.jpg',
        jpeg_width: 3500,
        jpeg_height: 3500,
        sample_url: 'https://files.yande.re/sample/a/1200001.jpg',
        sample_width: 1200,
        sample_height: 1200,
        preview_url: 'https://assets.yande.re/data/preview/a.jpg',
        rating: 's',
      },
      {
        id: 1200002,
        width: 1527,
        height: 2000,
        file_url: 'https://files.yande.re/image/b/1200002.png',
        file_ext: 'png',
        jpeg_url: 'https://files.yande.re/jpeg/b/1200002.jpg',
        jpeg_width: 1527,
        jpeg_height: 2000,
        preview_url: 'https://assets.yande.re/data/preview/b.jpg',
        rating: 's',
      },
    ]),
  )

  assert.deepEqual(big && rendition(big), {
    file: 'https://files.yande.re/jpeg/a/1200001.jpg',
    width: 3500,
    height: 3500,
    ext: 'jpg',
  })
  assert.equal(small && rendition(small), small)

  const [unsampled] = parseMoebooru(
    JSON.stringify([
      {
        id: 7,
        width: 20000,
        height: 21750,
        file_url: 'https://files.yande.re/image/c/7.png',
        file_ext: 'png',
        preview_url: 'https://assets.yande.re/data/preview/c.jpg',
      },
    ]),
  )

  assert.equal(unsampled && rendition(unsampled), undefined)
})

test('retryAfter reads delay seconds or an http date, and waits a minute when the site names neither', () => {
  const now = Date.parse('2026-09-20T12:00:00Z')
  assert.equal(retryAfter('30', now), 30_000)
  assert.equal(retryAfter('Sun, 20 Sep 2026 12:00:12 GMT', now), 12_000)
  assert.equal(retryAfter('Sun, 20 Sep 2026 11:59:00 GMT', now), 0)
  assert.equal(retryAfter(null, now), 60_000)
})

test('parseCount reads the count attribute of the post list', () => {
  assert.equal(parseCount('<?xml version="1.0"?><posts count="33" offset="0"></posts>'), 33)
  assert.equal(parseCount('<html>'), 0)
})

test('mates groups palettes by uploader and skips posts with none', () => {
  const owners = new Map([
    ['wren', 'inkwell'],
    ['orla', 'inkwell'],
    ['pip', ''],
  ])

  assert.deepEqual([...mates(owners)], [['inkwell', ['orla', 'wren']]])
})

test('parseMoebooru takes the extension from file_ext and the uploader from author', () => {
  const [found] = parseMoebooru(
    JSON.stringify([
      {
        id: 200001,
        width: 1197,
        height: 2599,
        file_url: 'https://files.yande.re/image/4dd1/yande.re%20200001%20orla_(starfall).png',
        file_ext: 'png',
        preview_url: 'https://assets.yande.re/data/preview/4d/d1/4dd1.jpg',
        author: 'paperboat',
        rating: 's',
        tags: 'orla_(starfall) starfall',
      },
    ]),
  )

  assert.deepEqual(
    [found?.id, found?.ext, found?.owner, found && rated(yande, found)],
    [200001, 'png', 'paperboat', true],
  )
})

test('a file_ext that is not a plain extension is not taken, so it can never lead a cache path out of its folder', () => {
  const post = (file_ext: string) => ({
    id: 7,
    width: 10,
    height: 10,
    file_url: 'https://files.yande.re/image/ab/7.png',
    file_ext,
    preview_url: 'https://assets.yande.re/data/preview/ab/7.jpg',
  })

  const [moe] = parseMoebooru(JSON.stringify([post('png/../../../../.zshrc')]))

  const [dan] = parseDanbooru(
    JSON.stringify([
      {
        ...post('../x'),
        file_url: 'https://cdn.donmai.us/original/ab/7.jpg',
        preview_file_url: 'https://cdn.donmai.us/180x180/ab/7.jpg',
      },
    ]),
  )

  assert.deepEqual([moe?.ext, dan?.ext], ['png', 'jpg'])
})

test('the url builders pass the tags through as given, rating included', () => {
  for (const site of SITES.filter((s) => s.key === 'yande' || s.key === 'konachan')) {
    for (const url of [site.postsUrl('orla_(starfall) rating:s', 0), site.countUrl('orla_(starfall) rating:s')]) {
      assert.match(new URL(url).searchParams.get('tags') ?? '', / rating:s$/, `${site.name}: ${url}`)
    }
  }
})

test('a danbooru account is asked for by a name, a number or a profile link, and off stops the asking', () => {
  const { read, want, whoUrl, who } = DANBOORU_ACCOUNT
  assert.deepEqual(want(' 4242 '), { id: '4242' })
  assert.deepEqual(want('https://shima.donmai.us/users/4242?tab=posts'), { id: '4242' })
  assert.deepEqual(want('paper boat'), { name: 'paper_boat' })
  assert.equal(want('https://shima.donmai.us/profile'), undefined)
  assert.equal(want('x'), undefined)
  assert.deepEqual([read('off'), read('0'), read('paper_boat'), read('007')], ['off', '', '', '7'])
  assert.equal(new URL(whoUrl('https://d.test', { name: 'paper_boat' })).searchParams.get('search[name]'), 'paper_boat')
  assert.equal(new URL(whoUrl('https://d.test', { id: '4242' })).pathname, '/users/4242.json')
  const found = { id: 4242, name: 'paper_boat', created_at: '2021-03-04T05:06:07.000-05:00' }
  assert.deepEqual(who(JSON.stringify([found])), { id: '4242', name: 'paper_boat', joined: '2021' })
  assert.deepEqual(who(JSON.stringify(found)), who(JSON.stringify([found])))
  assert.equal(who('[]'), undefined)
})

test('danbooru is searched on shima, the name of its own that networks blocking the main one let through', () => {
  assert.equal(new URL(dan.postsUrl('x', 0)).host, 'shima.donmai.us')
})

test('a chosen list is cut to what each site can OR: its budget, or one where it cannot OR', () => {
  assert.deepEqual(pickedNames(dan, ['a', 'b', 'c']), ['a', 'b'])
  assert.deepEqual(pickedNames({ ors: false, tagBudget: 3 }, ['a', 'b']), ['a'])
  assert.deepEqual(pickedNames(yande, ['a', 'b', 'c']), ['a', 'b', 'c'])
  assert.deepEqual(pickedNames(kona, ['a', 'b', 'c']), ['a', 'b', 'c'])
})

test('related tags are the characters danbooru names, and a challenge page names none', () => {
  const body = JSON.stringify({
    related_tags: [
      { tag: { name: 'lumi_(glass_arcade)', post_count: 90 }, frequency: 0.5 },
      { tag: { name: 'tamsin', post_count: 34 }, frequency: 0.19 },
      { tag: {} },
    ],
  })

  assert.deepEqual(parseRelated(body), [
    { value: 'lumi_(glass_arcade)', count: 90 },
    { value: 'tamsin', count: 34 },
  ])
  assert.deepEqual(parseRelated('<html>Just a moment...</html>'), [])
})

test('every site names the tag that sorts by score', () => {
  assert.deepEqual(
    SITES.map((s) => s.best),
    ['order:score', 'order:score', 'order:score', 'order:fav'],
  )
})

test('pages are counted from zero everywhere, whichever way each site numbers them', () => {
  assert.equal(new URL(dan.postsUrl('x', 0)).searchParams.get('page'), '1')
  assert.equal(new URL(yande.postsUrl('x', 0)).searchParams.get('page'), '1')
})

test('originHost keeps the site a source url points at and drops free-text sources', () => {
  assert.equal(originHost('http://img01.pixiv.net/img/x/123.jpg'), 'pixiv.net')
  assert.equal(originHost('https://inkwell.deviantart.com/art/1'), 'deviantart.com')
  assert.equal(originHost('Image board'), '')
  assert.equal(originHost(''), '')
})

test('parseMoebooru reads the artist out of the tag types the same answer carries', () => {
  const [found] = parseMoebooru(
    JSON.stringify({
      posts: [
        {
          id: 200001,
          width: 1197,
          height: 2599,
          file_url: 'https://files.yande.re/image/4dd1/x.png',
          file_ext: 'png',
          preview_url: 'https://assets.yande.re/data/preview/4d.jpg',
          author: 'paperboat',
          score: 42,
          rating: 's',
          tags: 'orla_(starfall) starfall inkwell',
        },
      ],
      tags: { 'orla_(starfall)': 'character', starfall: 'copyright', inkwell: 'artist' },
    }),
  )

  assert.deepEqual(found?.named.artist, ['inkwell'])
  assert.equal(found?.score, 42)
})

test('parseDanbooru takes the artist, the score, the 360 px preview and only the variants ttheme can decode', () => {
  const [found] = parseDanbooru(
    JSON.stringify([
      {
        id: 12000001,
        image_width: 9000,
        image_height: 9000,
        file_url: 'https://cdn.donmai.us/original/e1/cb/e1cb.png',
        file_ext: 'png',
        preview_file_url: 'https://cdn.donmai.us/180x180/e1/cb/e1cb.jpg',
        score: 7,
        tag_string: 'wren_(starfall) starfall inkwell',
        tag_string_artist: 'inkwell',
        media_asset: {
          variants: [
            { type: '180x180', width: 180, height: 180, file_ext: 'jpg', url: 'https://cdn.donmai.us/180x180/e.jpg' },
            { type: '360x360', width: 360, height: 360, file_ext: 'jpg', url: 'https://cdn.donmai.us/360x360/e.jpg' },
            { type: '720x720', width: 720, height: 720, file_ext: 'webp', url: 'https://cdn.donmai.us/720x720/e.webp' },
            { type: 'sample', width: 850, height: 850, file_ext: 'jpg', url: 'https://cdn.donmai.us/sample/e.jpg' },
          ],
        },
      },
    ]),
  )

  assert.deepEqual(found?.named.artist, ['inkwell'])
  assert.equal(found?.score, 7)
  assert.deepEqual(
    found?.smaller.map((v) => [v.width, v.ext]),
    [
      [850, 'jpg'],
      [360, 'jpg'],
      [180, 'jpg'],
    ],
  )
  assert.equal(found && rendition(found)?.width, 850)
  assert.equal(found?.preview, 'https://cdn.donmai.us/360x360/e.jpg', 'the tile preview is the 360 px one')
})

test('parseCounts reads the number danbooru answers a count query with', () => {
  assert.equal(parseCounts('{"counts":{"posts":1026}}'), 1026)
  assert.equal(parseCounts(''), 0)
  assert.ok(Number.isNaN(parseCounts('{"counts":{"posts":null}}')), 'a count danbooru gave up on is unknown, not 0')
})

test('postRef turns a pasted post page, a site:id or a bare number into one post to jump to', () => {
  assert.deepEqual(postRef('https://yande.re/post/show/200001', dan), { site: yande, id: 200001 })
  assert.deepEqual(postRef('https://danbooru.donmai.us/posts/12000001', yande), { site: dan, id: 12000001 })
  assert.deepEqual(postRef('konachan:244200', dan), { site: kona, id: 244200 })
  assert.deepEqual(postRef('7100001', dan), { site: dan, id: 7100001 })
  assert.equal(postRef('orla_(starfall)', dan), undefined)
  assert.equal(postRef('https://safebooru.org/index.php?page=post&s=view&id=7100001', dan), undefined)
})

test('parseSuggestions keeps each completed tag with its post count', () => {
  assert.deepEqual(
    parseSuggestions(
      JSON.stringify([
        { type: 'tag-word', label: 'orla (starfall)', value: 'orla_(starfall)', category: 4, post_count: 937 },
        { type: 'tag-word', label: 'x', value: '', post_count: 1 },
      ]),
    ),
    [{ value: 'orla_(starfall)', count: 937 }],
  )
  assert.deepEqual(parseSuggestions(''), [])
})

const listed = (fields: Record<string, string | number | boolean | null>) => ({
  id: 7,
  width: 1600,
  height: 1000,
  file_url: 'https://x/7.png',
  preview_url: 'https://x/p7.jpg',
  preview_file_url: 'https://x/p7.jpg',
  ...fields,
})

test('danbooru knows whether a picture shows one person, the moebooru sites leave it unknown', () => {
  const [alone] = parseDanbooru(JSON.stringify([listed({ tag_string: 'orla_(starfall) solo' })]))
  const [crowd] = parseDanbooru(JSON.stringify([listed({ tag_string: 'orla_(starfall) 2girls' })]))
  const [moe] = parseMoebooru(JSON.stringify([listed({ tags: 'orla_(starfall) solo' })]))
  assert.deepEqual([alone?.solo, crowd?.solo, moe?.solo], [true, false, undefined])
})

test('a post names its family by the parent it hangs under, or by itself when it has children', () => {
  const [child] = parseMoebooru(JSON.stringify([listed({ parent_id: 3, tags: '' })]))
  const [parent] = parseDanbooru(JSON.stringify([listed({ has_children: true, tag_string: '' })]))
  const [alone] = parseDanbooru(JSON.stringify([listed({ parent_id: null, has_children: false, tag_string: '' })]))
  assert.deepEqual([child?.family, parent?.family, alone?.family], [3, 7, 0])
})

test('a moebooru post borrows the tags danbooru holds for the same file, headcount included', () => {
  const posts = parseMoebooru(
    JSON.stringify([listed({ id: 1, md5: 'aa', tags: 'x' }), listed({ id: 2, md5: 'bb', tags: 'x' })]),
  )

  lend(posts, parseLent(JSON.stringify([{ md5: 'aa', tag_string: 'x solo comic' }])))
  assert.deepEqual(
    posts.map((p) => [p.tags, p.solo]),
    [
      [['x', 'solo', 'comic'], true],
      [['x'], undefined],
    ],
  )
})

test('a post takes from danbooru only the credits it lacks, one role at a time', () => {
  const posts = parseMoebooru(
    JSON.stringify({
      posts: [listed({ id: 1, md5: 'aa', tags: 'orla', source: 'https://x.com/a/status/1' })],
      tags: { orla: 'character' },
    }),
  )

  const [bare] = parseMoebooru(JSON.stringify([listed({ id: 5, md5: 'bb', tags: '', source: '' })]))
  lend(
    [...posts, ...(bare ? [bare] : [])],
    parseLent(
      JSON.stringify([
        {
          md5: 'aa',
          tag_string_artist: 'paperboat',
          tag_string_character: 'orla_(starfall)',
          source: 'https://pixiv.net/artworks/2',
        },
        {
          md5: 'bb',
          tag_string_artist: 'inkwell',
          tag_string_copyright: 'glass_arcade',
          source: 'https://pixiv.net/3',
        },
      ]),
    ),
  )
  assert.deepEqual(
    [posts[0]?.named, posts[0]?.source],
    [{ artist: ['paperboat'], character: ['orla'], copyright: [] }, 'https://x.com/a/status/1'],
  )
  assert.deepEqual(
    [bare?.named, bare?.source],
    [{ artist: ['inkwell'], character: [], copyright: ['glass_arcade'] }, 'https://pixiv.net/3'],
  )
})

test('a pixiv file or old illust link is credited as the artwork page it came from', () => {
  for (const file of [
    'https://i.pximg.net/img-original/img/2023/11/30/20/19/54/100000123_p0.jpg',
    'https://i.pximg.net/c/600x1200_90/img-master/img/2023/11/30/20/19/54/100000123_p1_master1200.jpg',
    'https://i3.pixiv.net/img-original/img/2014/01/02/03/04/05/100000123_p0.png',
    'http://i2.pixiv.net/img07/img/inkwell/100000123.png',
    'https://www.pixiv.net/member_illust.php?mode=medium&illust_id=100000123',
  ]) {
    assert.equal(sourcePage(file), 'https://www.pixiv.net/artworks/100000123', file)
  }

  for (const kept of [
    'https://www.pixiv.net/en/artworks/100000456',
    'https://x.com/paperboat/status/2000000000000000123',
    'https://booth.pximg.net/fcecdcff-8acd-4cc/i/2310/abc.jpg',
    'pixiv 12345',
    '',
  ]) {
    assert.equal(sourcePage(kept), kept)
  }
})

test('a file danbooru also holds is fetched from its cdn, and a list that named no file takes that one', () => {
  const [moe] = parseMoebooru(JSON.stringify([listed({ id: 1, md5: 'aa', tags: 'x' })]))
  const [bare] = parseMoebooru(JSON.stringify([listed({ id: 5, md5: 'bb', tags: 'y', file_url: '' })]))

  const lent = parseLent(
    JSON.stringify([
      { md5: 'aa', tag_string: 'x', file_url: 'https://cdn.donmai.us/original/aa/00/aa.png' },
      { md5: 'bb', tag_string: 'y', file_url: 'https://cdn.donmai.us/original/bb/00/bb.jpg' },
    ]),
  )

  lend(
    [moe, bare].filter((p) => p !== undefined),
    lent,
  )
  assert.deepEqual(moe?.mirror, {
    file: 'https://cdn.donmai.us/original/aa/00/aa.png',
    preview: 'https://cdn.donmai.us/360x360/aa/00/aa.jpg',
  })
  assert.equal(moe?.file, 'https://x/7.png', 'the post keeps its own file')
  assert.deepEqual([bare?.file, bare?.ext], ['https://cdn.donmai.us/original/bb/00/bb.jpg', 'jpg'])
})

test('the files to borrow for go to danbooru as one md5 list', () => {
  const url = new URL(lentUrl(['aa', 'bb']))
  assert.equal(url.host, 'shima.donmai.us')
  assert.equal(url.searchParams.get('tags'), 'md5:aa,bb')
})

test('parseTagList reads a moebooru tag search as completions with their post counts', () => {
  assert.deepEqual(
    parseTagList(
      JSON.stringify([{ id: 33398, name: 'orla_(starfall)', count: 86, type: 4, ambiguous: false }, { id: 1 }]),
    ),
    [{ value: 'orla_(starfall)', count: 86 }],
  )
})

test("a redirect keeps the query the target left off, and keeps the target's own", () => {
  assert.equal(
    redirected('https://yande.re/post.json?tags=orla&limit=100', 'https://yande.re/post/index.json'),
    'https://yande.re/post/index.json?tags=orla&limit=100',
  )
  assert.equal(redirected('https://a.test/x?q=1', '/y?z=2'), 'https://a.test/y?z=2')
})

test('find fetches only web addresses, wherever an answer or a redirect points', async () => {
  const asked: string[] = []

  const fetched = spyOn(globalThis, 'fetch').mockImplementation(
    Object.assign(
      async (url: Parameters<typeof fetch>[0]) => {
        asked.push(url instanceof Request ? url.url : String(url))

        return new Response(null, { status: 302, headers: { location: 'file:///outside' } })
      },
      { preconnect },
    ),
  )

  const { signal } = new AbortController()

  try {
    await assert.rejects(fetchBytes(site('yande'), 'file:///outside', signal), /not a web address/)
    assert.deepEqual(asked, [])
    await assert.rejects(fetchBytes(site('yande'), 'https://cdn.test/a.png', signal), /not a web address/)
    assert.deepEqual(asked, ['https://cdn.test/a.png'])
  } finally {
    fetched.mockRestore()
  }
})

test('a file past the most find keeps is refused before it fills memory', async () => {
  const fetched = spyOn(globalThis, 'fetch').mockImplementation(
    Object.assign(async () => new Response('x', { headers: { 'content-length': String(2 ** 40) } }), { preconnect }),
  )

  try {
    await assert.rejects(
      fetchBytes(SITES[0] as Site, 'https://cdn.test/a.png', new AbortController().signal),
      /sent a file over 256 MB/,
    )
  } finally {
    fetched.mockRestore()
  }
})

test('a request cut off by a connection reset is tried again', async () => {
  let calls = 0

  const fetched = spyOn(globalThis, 'fetch').mockImplementation(
    Object.assign(
      async () => {
        calls++

        if (calls === 1) {
          throw new TypeError('fetch failed', {
            cause: Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }),
          })
        }

        return new Response('[]')
      },
      { preconnect },
    ),
  )

  try {
    assert.deepEqual(await fetchPosts(yande, 'x', 0, new AbortController().signal), [])
    assert.equal(calls, 2)
  } finally {
    fetched.mockRestore()
  }
})

test('what find borrows from danbooru never sits out a 429, and is not asked again while danbooru wants a wait', async () => {
  const clock = spyOn(Date, 'now').mockReturnValue(Date.now() - 300_000)
  let calls = 0

  const fetched = spyOn(globalThis, 'fetch').mockImplementation(
    Object.assign(
      async () => {
        calls++

        return new Response(null, { status: 429, headers: { 'retry-after': '30' } })
      },
      { preconnect },
    ),
  )

  const { signal } = new AbortController()

  try {
    await assert.rejects(fetchLent(['0'.repeat(32)], signal, true), /danbooru answered 429/)
    await assert.rejects(fetchLent(['0'.repeat(32)], signal, true), /danbooru asks to wait 30s/)
    assert.equal(calls, 1)
  } finally {
    fetched.mockRestore()
    clock.mockRestore()
  }
})
