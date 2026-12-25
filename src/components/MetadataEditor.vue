<script setup lang="ts">
import type { MetadataState } from '@/edit-metadata';
import { ref, useTemplateRef, watch } from 'vue';
import AddNewSetting from './AddNewSetting.vue';
import { computed } from '@vue/reactivity';
import type { MultiSelectMethods } from 'primevue/multiselect';
import IconTimes from '@primeicons/vue/times';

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
			<span class="font-bold text-2xl">Puzzle Metadata</span>
		</template>
		<template #closeicon>
			<IconTimes :size="22" />
		</template>
		<section class="space-y-3">
			<div class="flex flex-col font-semibold">
				<label for="title">Title</label>
				<InputText id="title" autocomplete="off" v-model="model.metadata.title" />
			</div>
			<div class="flex flex-col">
				<label for="author">Author</label>
				<InputText id="author" autocomplete="off" v-model="model.metadata.author" />
			</div>
			<div class="flex flex-col">
				<label for="rules">Rules</label>
				<Textarea id="rules" v-model="model.metadata.rules" rows="16" />
			</div>
			<div v-if="model.metadata.msgcorrect != null" class="flex flex-col">
				<label for="msgcorrect">Solution Message</label>
				<Textarea id="msgcorrect" spellcheck="false" v-model="model.metadata.msgcorrect" rows="2" />
			</div>
			<div class="flex flex-col">
				<label for="rules">Puzzle Settings</label>
				<MultiSelect
					id="settings"
					ref="multiselect"
					class="w-[60%]"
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
		</section>
		<template #footer>
			<div class="inline-flex gap-3">
				<Button size="large" label="Cancel" outlined severity="secondary" @click="close" autofocus />
				<Button size="large" label="Save" @click="saveClick" autofocus />
			</div>
		</template>
	</Dialog>
</template>

<style lang="postcss" scoped>
textarea {
	resize: both;
	width: min(55rem, 90vw);
	min-height: 3rem;
	min-width: 20rem;
	word-break: break-word;
	letter-spacing: 0.02em;
}

input {
	letter-spacing: 0.02em;
}
</style>
