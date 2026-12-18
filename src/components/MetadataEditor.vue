<script setup lang="ts">
import type { MetadataState } from '@/edit-metadata';
import { ref, useTemplateRef, watch } from 'vue';
import AddNewSetting from './AddNewSetting.vue';
import { computed } from '@vue/reactivity';
import type { MultiSelectMethods } from 'primevue/multiselect';

const model = defineModel<MetadataState>({ default: () => ({}) as MetadataState });
const emit = defineEmits<{
	update: [value: MetadataState]; // named tuple syntax
}>();

const selectionLimit = 10;
const defaultSettings = ['conflictchecker=0', 'nogrid=1', 'dashedgrid=1', 'toolletter=1', 'toolpen=1', 'arrowsabovelines=1', 'arrowsabovelines=0'];
const availableSettings = ref([] as string[]);
const selectedSettings = ref<string[]>([]);

const multiselect = useTemplateRef<MultiSelectMethods>('multiselect');

function addSetting(setting: string) {
	if (!availableSettings.value.includes(setting)) availableSettings.value.push(setting);
	if (!selectedSettings.value.includes(setting)) selectedSettings.value.push(setting);
	multiselect.value?.hide();
}

const isVisible = computed(() => model.value.dialogVisible);
watch(isVisible, visible => {
	if (!visible) return;
	//
	// initialize
	//
	availableSettings.value = [...defaultSettings];
	selectedSettings.value = [];
	const metadataSettings = model.value.metadata.settings ?? {};
	Object.keys(model.value.metadata.settings ?? {}).forEach(name => addSetting(`${name}=${metadataSettings[name]}`));
});

watch(
	selectedSettings,
	value => {
		//
		// Remove same setting name but with different value
		//
		const newSetting = value[value.length - 1]; // newly selected item is always at the end
		const name = /^([^=]+=)/.exec(newSetting)?.[0] ?? '-';
		const itemToTeRemove = value.findIndex(s => s.startsWith(name) && s !== newSetting);
		if (itemToTeRemove > -1) {
			selectedSettings.value.splice(itemToTeRemove, 1);
		}
	},
	{ deep: true }, // Required for watching array content
);

function saveClick() {
	//
	// Convert selectedSettings to metadata.settings
	//
	const metadataSettings = selectedSettings.value.reduce((settings, s) => {
		const [k, v = ''] = s.split('=', 2);
		settings[k] = v;
		return settings;
	}, {} as Dictionary);
	model.value.metadata.settings = metadataSettings;

	close();
	emit('update', model.value);
}

function close() {
	model.value.dialogVisible = false;
}
</script>

<template>
	<Dialog v-model:visible="model.dialogVisible" draggable modal header="Edit Profile">
		<template #header>
			<div class="inline-flex align-items-center justify-center gap-2">
				<span class="font-bold whitespace-nowrap text-2xl">Puzzle Metadata</span>
			</div>
		</template>
		<div class="flex flex-column align-items-left gap-1 mb-3">
			<label for="title" class="font-semibold w-24">Title</label>
			<InputText id="title" class="shadow-2" autocomplete="off" v-model="model.metadata.title" />
		</div>
		<div class="flex flex-column align-items-left gap-1 mb-3">
			<label for="author" class="font-semibold w-24">Author</label>
			<InputText id="author" class="shadow-2" autocomplete="off" v-model="model.metadata.author" />
		</div>
		<div class="flex flex-column align-items-left gap-1 mb-3">
			<label for="rules" class="font-semibold w-24">Rules</label>
			<Textarea id="rules" class="shadow-2" v-model="model.metadata.rules" rows="16" />
		</div>
		<div v-if="model.metadata.msgcorrect != null" class="flex flex-column align-items-left gap-1 mb-3">
			<label for="msgcorrect" class="font-semibold w-24">Solution Message</label>
			<Textarea id="msgcorrect" class="shadow-2" spellcheck="false" v-model="model.metadata.msgcorrect" rows="2" />
		</div>
		<div class="flex flex-column align-items-left gap-1 mb-3">
			<label for="rules" class="font-semibold w-24">Puzzle Settings</label>
			<MultiSelect
				id="settings"
				ref="multiselect"
				:style="{ width: '60%' }"
				v-model="selectedSettings"
				xdisplay="chip"
				:selectionLimit="selectionLimit"
				:options="availableSettings"
				placeholder="Puzzle Settings"
			>
				<template #footer>
					<div class="p-3 flex justify-between">
						<AddNewSetting :disabled="selectedSettings.length >= selectionLimit" @newsetting="addSetting" />
					</div>
				</template>
			</MultiSelect>
		</div>
		<template #footer>
			<div class="inline-flex gap-3">
				<Button label="Cancel" outlined severity="secondary" @click="close" autofocus />
				<Button label="Save" @click="saveClick" autofocus />
			</div>
		</template>
	</Dialog>
</template>

<style scoped>
textarea {
	resize: both;
	width: min(55rem, 90vw);
	min-height: 3rem;
	word-break: break-word;
}
</style>
