import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUiStore = defineStore('ui', () => {
  const isModalOpen = ref(false)
  const isSidebarOpen = ref(false)
  const activeTab = ref('')
  const selectedDay = ref('')

  function openModal(): void {
    isModalOpen.value = true
  }

  function closeModal(): void {
    isModalOpen.value = false
  }

  function toggleModal(): void {
    isModalOpen.value = !isModalOpen.value
  }

  function openSidebar(): void {
    isSidebarOpen.value = true
  }

  function closeSidebar(): void {
    isSidebarOpen.value = false
  }

  function toggleSidebar(): void {
    isSidebarOpen.value = !isSidebarOpen.value
  }

  function setActiveTab(tabId: string): void {
    activeTab.value = tabId
  }

  function clearActiveTab(): void {
    activeTab.value = ''
  }

  /**
   * Remembers the day open on Today so adding food from anywhere logs to it.
   */
  function setSelectedDay(day: string): void {
    selectedDay.value = day
  }

  return {
    isModalOpen,
    isSidebarOpen,
    activeTab,
    selectedDay,
    openModal,
    closeModal,
    toggleModal,
    openSidebar,
    closeSidebar,
    toggleSidebar,
    setActiveTab,
    clearActiveTab,
    setSelectedDay,
  }
})
