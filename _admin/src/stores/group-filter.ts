import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface GroupFilterState {
  /** id ของกลุ่ม LINE ที่เลือกดู (null = ทุกกลุ่ม) */
  groupId: string | null
  setGroupId: (id: string | null) => void
}

export const useGroupFilter = create<GroupFilterState>()(
  persist(
    (set) => ({
      groupId: null,
      setGroupId: (groupId) => set({ groupId }),
    }),
    { name: 'admin-group-filter' },
  ),
)

export const useGroupId = () => useGroupFilter((s) => s.groupId)
