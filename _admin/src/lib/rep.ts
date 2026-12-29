/** แอดมินที่ใช้ LIFF ไม่ใช่เซลล์ จึงไม่ต้องอยู่กลุ่มไหน */
export function isAdminRep(rep: { role?: string; isAdmin?: boolean }) {
  return rep.role === 'admin' || !!rep.isAdmin
}
