<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import { useFlows } from '@/composables/useFlows'
import { useFlowExport } from '@/composables/useFlowExport'
import { useLocalFileSync } from '@/composables/useLocalFileSync'
import FlowInspector from '@/components/FlowInspector.vue'
import CodeExportModal from '@/components/CodeExportModal.vue'

const open = ref(false)
const collapsed = ref(false)
const flowsStore = useFlows()
const flowExportStore = useFlowExport()
const localFileSync = useLocalFileSync()
const toast = useToast()

const exportModalOpen = ref(false)
const exportCode = ref('')
const exportFormat = ref('')
const exportFilename = ref('')
const fileError = ref('')

const flowLinks = computed(() => flowsStore.flows.value.map(flow => ({
  label: flow.name,
  icon: 'i-lucide-file-text',
  active: flowsStore.activeFlowId.value === flow.id,
  onSelect: () => flowsStore.selectFlow(flow.id),
})))

const actionLinks = computed(() => [{
  label: 'New Flow',
  icon: 'i-lucide-plus',
  onSelect: () => flowsStore.createFlow(),
}])

const links = computed(() => [flowLinks.value, actionLinks.value] satisfies NavigationMenuItem[][])

const groups = computed(() => [{
  id: 'flows',
  label: 'Flows',
  items: links.value.flat(),
}])

const importFileRef = ref<HTMLInputElement>()

function handleImport() {
  importFileRef.value?.click()
}

async function handleOpenYaml() {
  fileError.value = ''

  try {
    await localFileSync.openYamlFile()
  }
  catch (error) {
    if ((error as DOMException).name !== 'AbortError') {
      fileError.value = error instanceof Error ? error.message : 'Failed to open YAML file.'
    }
  }
}

async function handleSave() {
  fileError.value = ''

  try {
    await localFileSync.saveActiveFlow()
    toast.add({
      title: 'Saved',
      description: `${localFileSync.activeFileName.value || 'Flow'} was saved successfully.`,
      color: 'success',
    })
  }
  catch (error) {
    fileError.value = error instanceof Error ? error.message : 'Failed to save YAML file.'
  }
}

async function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]

  if (file) {
    try {
      await flowsStore.importFlowFromFile(file)
      target.value = ''
    }
    catch (error) {
      console.error('Failed to import flow:', error)
      fileError.value = error instanceof Error ? error.message : 'Failed to import flow.'
    }
  }
}

function handleExportJson() {
  const code = flowExportStore.getFlowContent('json')

  if (code) {
    exportCode.value = code
    exportFormat.value = 'json'
    exportFilename.value = `${flowExportStore.activeFlow.value?.name || 'flow'}.json`
    exportModalOpen.value = true
  }
}

function handleExportYaml() {
  const code = flowExportStore.getFlowContent('yaml')

  if (code) {
    exportCode.value = code
    exportFormat.value = 'yaml'
    exportFilename.value = `${flowExportStore.activeFlow.value?.name || 'flow'}.yaml`
    exportModalOpen.value = true
  }
}

function handleExportWorkerCode() {
  const code = flowExportStore.getWorkerCode()

  if (code) {
    exportCode.value = code
    exportFormat.value = 'python'
    exportFilename.value = `${flowExportStore.activeFlow.value?.name || 'flow'}_worker.py`
    exportModalOpen.value = true
  }
}

function handleAddNode() {
  flowsStore.addNode({ x: 300, y: 200 })
}

function handleDeleteFlow(flowId: string) {
  flowsStore.deleteFlow(flowId)
}

if (flowsStore.flows.value.length === 0) {
  flowsStore.createFlow()
}
</script>

<template>
  <div>
    <UDashboardGroup>
      <UDashboardSidebar
        id="default"
        v-model:open="open"
        v-model:collapsed="collapsed"
        collapsible
        resizable
        :min-size="8"
        :default-size="10"
        :max-size="20"
        class="bg-elevated/25"
        :ui="{ footer: 'lg:border-t lg:border-default' }"
      >
        <template #header="{ collapsed: isCollapsed }">
          <div class="flex items-center justify-between w-full">
            <span
              v-if="!isCollapsed"
              class="font-semibold text-sm truncate"
            >
              Flows
            </span>
            <UDashboardSidebarCollapse class="ms-auto" />
          </div>
        </template>

        <template #default="{ collapsed: isCollapsed }">
          <UDashboardSearchButton
            :collapsed="isCollapsed"
            class="bg-transparent ring-default"
          />

          <div class="space-y-1">
            <template
              v-for="flow in flowsStore.flows.value"
              :key="flow.id"
            >
              <UContextMenu
                :items="[
                  [
                    { label: 'Delete', icon: 'i-heroicons-trash', onSelect: () => handleDeleteFlow(flow.id) },
                  ],
                ]"
              >
                <button
                  class="w-full flex items-center gap-3 px-3 py-2 text-left text-sm rounded-md transition-colors hover:bg-gray-100 dark:hover:bg-gray-800"
                  :class="{
                    'bg-blue-50 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300': flowsStore.activeFlowId.value === flow.id,
                    'justify-center px-2': isCollapsed,
                  }"
                  :title="flow.name"
                  @click="flowsStore.selectFlow(flow.id)"
                >
                  <UIcon
                    name="i-lucide-file-text"
                    class="h-4 w-4 flex-shrink-0"
                  />
                  <span
                    v-if="!isCollapsed"
                    class="truncate flex-1"
                  >
                    {{ flow.name }}
                  </span>
                </button>
              </UContextMenu>
            </template>
          </div>

          <UNavigationMenu
            :collapsed="isCollapsed"
            :items="links[1]"
            orientation="vertical"
            tooltip
            class="mt-auto"
          />
        </template>
      </UDashboardSidebar>

      <UDashboardSearch :groups="groups" />

      <UDashboardPanel
        id="flow-editor"
        resizable
        :min-size="35"
        :default-size="55"
        :max-size="75"
        class="min-w-0"
      >
        <UDashboardNavbar title="Livekit Flows Editor">
          <template #right>
            <UButton
              size="sm"
              variant="soft"
              :disabled="!localFileSync.canUseFileSystemAccess.value"
              title="Open a YAML file and remember it for Save"
              @click="handleOpenYaml"
            >
              <UIcon name="i-heroicons-folder-open" />
              Open
            </UButton>

            <UButton
              size="sm"
              variant="soft"
              :disabled="!localFileSync.canSave.value"
              :title="localFileSync.activeFileName.value ? `Save to ${localFileSync.activeFileName.value}` : 'Open a local YAML file first'"
              @click="handleSave"
            >
              <UIcon name="i-heroicons-arrow-down-tray" />
              Save{{ localFileSync.activeFileName.value ? ` ${localFileSync.activeFileName.value}` : '' }}
            </UButton>

            <UButton
              size="sm"
              variant="soft"
              @click="handleImport"
            >
              <UIcon name="i-heroicons-arrow-up-tray" />
              Import
            </UButton>

            <input
              ref="importFileRef"
              type="file"
              class="hidden"
              accept=".json,.yaml,.yml"
              @change="handleFileChange"
            >

            <UDropdownMenu
              :items="[
                [
                  { label: 'JSON', icon: 'i-heroicons-document-text', onSelect: handleExportJson },
                  { label: 'YAML', icon: 'i-heroicons-document-text', onSelect: handleExportYaml },
                  { label: 'LiveKit Worker', icon: 'i-heroicons-code-bracket', onSelect: handleExportWorkerCode },
                ],
              ]"
            >
              <UButton
                size="sm"
                variant="soft"
              >
                <UIcon name="i-heroicons-arrow-down-tray" />
                Export
              </UButton>
            </UDropdownMenu>

            <UButton
              size="sm"
              title="Add a new node to the flow"
              @click="handleAddNode"
            >
              <UIcon name="i-heroicons-plus-circle" />
              Add Node
            </UButton>
          </template>
        </UDashboardNavbar>

        <UAlert
          v-if="fileError"
          class="m-4"
          color="error"
          variant="soft"
          :title="fileError"
          @close="fileError = ''"
        />

        <slot />
      </UDashboardPanel>

      <UDashboardPanel
        id="property-editor"
        class="min-w-0"
      >
        <FlowInspector />
      </UDashboardPanel>
    </UDashboardGroup>

    <CodeExportModal
      v-model="exportModalOpen"
      :code="exportCode"
      :format="exportFormat"
      :filename="exportFilename"
    />
  </div>
</template>
