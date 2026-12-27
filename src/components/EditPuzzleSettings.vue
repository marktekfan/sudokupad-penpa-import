<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from 'vue';

const selectedSettings = defineModel<string[]>('selectedSettings', { required: true });
const props = defineProps<{
	availableSettings: string[];
	addSetting?: (setting: string) => void;
}>();

const newSetting = ref('');

const pattern = String.raw`[a-zA-Z0-9_\-]+=[a-zA-Z0-9_\-]*`;
const validSettingRegEx = new RegExp(`^(?:${pattern})$`);
const isValidNewSetting = computed(() => validSettingRegEx.test(newSetting.value));

const inputfocused = ref(false);
const selectRef = useTemplateRef('select');

function onAddNewSetting() {
	props.addSetting?.(newSetting.value);
	selectRef.value?.hide();
	newSetting.value = '';
	inputfocused.value = false;
}

onMounted(() => {
	console.log('Component mounted');
});
onUnmounted(() => {
	console.log('Component unmounted');
});
</script>

<template>
	<MultiSelect
		id="edit-puzzle-settings"
		ref="select"
		class="w-[60%]"
		v-model="selectedSettings"
		:options="availableSettings"
		multiple
		checkmark
		placeholder="No puzzle settings"
	>
		<template #value="{ value, placeholder }">
			<span v-if="value?.length">
				{{ value.length <= 4 ? value.join(', ') : `${value.length} settings selected` }}
			</span>
			<span v-else>{{ placeholder }}</span>
		</template>

		<template #footer>
			<Form v-if="addSetting" @submit="onAddNewSetting" class="flex justify-start items-baseline gap-3 mx-3 my-1">
				<InputText v-model="newSetting" name="setting" spellcheck="false" @focus="inputfocused = true" @blur="inputfocused = false" />
				<Button v-if="isValidNewSetting" type="submit" label="Add" size="small" />
				<div v-if="(inputfocused && !isValidNewSetting) || (newSetting && !isValidNewSetting)" class="text-sm">
					Enter setting as:<span class="ml-1"> name=value</span>
				</div>
			</Form>
		</template>
	</MultiSelect>
</template>
