/**
 * สร้าง LINE Flex Message (bubble) สำหรับ liff.sendMessages()
 * — ส่งเป็นข้อความเดียว มีรูปเป็นตาราง 1–4 ช่อง (ช่องสุดท้ายขึ้น +N) แทนการส่งรูปแยกทีละข้อความ
 * — ส่งในนามเซลล์ ไม่เสียโควตา OA · ปุ่มใช้ได้เฉพาะ action แบบ uri
 * หน้า SuccessPage ใช้ข้อมูลชุดเดียวกันนี้วาดตัวอย่าง (FlexPreview)
 */
export interface FlexInput {
  kind: 'new' | 'follow_up'
  status: 'following' | 'won' | 'lost' | 'cancelled'
  siteCode: string
  title: string
  rows: [string, string][]
  note?: string
  photos: string[] // https URL ของรูป (R2)
  liffUrl: string  // https://liff.line.me/<LIFF_ID>/sites/<code>
  repName: string
}

const STATUS_TEXT = { following: 'ติดตาม', won: 'จบได้ ✓', lost: 'จบที่อื่น', cancelled: 'ยกเลิก' } as const
const STATUS_COLOR = { following: '#0A0A0A', won: '#16A34A', lost: '#DC2626', cancelled: '#737373' } as const

export function buildFlex(i: FlexInput) {
  const head = i.kind === 'new' ? 'งานใหม่' : STATUS_TEXT[i.status]
  const shown = i.photos.slice(0, 4)
  const more = i.photos.length - shown.length
  const img = (url: string, extra?: string) => ({
    type: 'box', layout: 'vertical', flex: 1, cornerRadius: '6px', height: shown.length === 1 ? '160px' : '96px',
    contents: [
      { type: 'image', url, aspectMode: 'cover', size: 'full', aspectRatio: '1:1' },
      ...(extra ? [{ type: 'box', layout: 'vertical', position: 'absolute', offsetTop: '0px', offsetStart: '0px', width: '100%', height: '100%',
        backgroundColor: '#00000080', justifyContent: 'center', contents: [{ type: 'text', text: extra, color: '#FFFFFF', align: 'center', weight: 'bold', size: 'lg' }] }] : []),
    ],
  })
  const grid = shown.length === 0 ? [] : shown.length <= 2
    ? [{ type: 'box', layout: 'horizontal', spacing: '4px', contents: shown.map((u) => img(u)) }]
    : [
        { type: 'box', layout: 'horizontal', spacing: '4px', contents: shown.slice(0, 2).map((u) => img(u)) },
        { type: 'box', layout: 'horizontal', spacing: '4px', contents: shown.slice(2).map((u, k) => img(u, k === shown.length - 3 && more > 0 ? `+${more}` : undefined)) },
      ]
  return {
    type: 'flex',
    altText: `${head} #${i.siteCode} ${i.title}`,
    contents: {
      type: 'bubble', size: 'kilo',
      header: {
        type: 'box', layout: 'horizontal', paddingAll: '12px', backgroundColor: STATUS_COLOR[i.status],
        contents: [
          { type: 'text', text: head, color: '#FFFFFF', weight: 'bold', size: 'sm', flex: 0 },
          { type: 'text', text: `#${i.siteCode}`, color: '#FFFFFFB3', size: 'sm', align: 'end' },
        ],
      },
      body: {
        type: 'box', layout: 'vertical', spacing: 'sm', paddingAll: '12px',
        contents: [
          { type: 'text', text: i.title, weight: 'bold', size: 'md', wrap: true },
          ...i.rows.map(([k, v]) => ({ type: 'box', layout: 'baseline', spacing: 'sm', contents: [
            { type: 'text', text: k, size: 'xs', color: '#737373', flex: 2 },
            { type: 'text', text: v, size: 'xs', wrap: true, flex: 5 },
          ] })),
          ...(i.note ? [{ type: 'text', text: i.note, size: 'xs', wrap: true, color: '#404040', margin: 'md' }] : []),
          ...(grid.length ? [{ type: 'box', layout: 'vertical', spacing: '4px', margin: 'md', contents: grid }] : []),
        ],
      },
      footer: {
        type: 'box', layout: 'vertical', paddingAll: '8px',
        contents: [{ type: 'button', style: 'link', height: 'sm', action: { type: 'uri', label: 'ดูรายละเอียด', uri: i.liffUrl } }],
      },
    },
  }
}
