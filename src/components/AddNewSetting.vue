<script setup lang="ts">
import Button from 'primevue/button';
import ConfirmPopup from 'primevue/confirmpopup';
import InputText from 'primevue/inputtext';
import { useConfirm } from 'primevue/useconfirm';
import { computed, ref, useId } from 'vue';

defineProps<{ disabled?: boolean }>();
const emit = defineEmits<{ newsetting: [setting: string] }>();
const confirm = useConfirm();
const id = useId();
const setting = ref('');
const attempted = ref(false);
const pattern = String.raw`[a-zA-Z0-9_\-]+=[a-zA-Z0-9_\-]*`;
const validSetting = new RegExp(`^(?:${pattern})$`);
const invalid = computed(() => attempted.value && !validSetting.test(setting.value));

function open(event: MouseEvent) {
	const target = event.currentTarget;
	if (!(target instanceof HTMLButtonElement)) return;
	target.focus();
	setting.value = '';
	attempted.value = false;
	confirm.require({
		target,
		group: id,
		message: 'Add a puzzle setting',
		accept: () => emit('newsetting', setting.value.trim()),
	});
}
</script>

<template>
	<Button
		type="button"
		label="Add New"
		severity="secondary"
		text
		size="small"
		icon="pi pi-plus"
		aria-haspopup="dialog"
		:disabled="disabled"
		@click="open"
	/>
	<ConfirmPopup v-on:click.stop.passive :group="id" :pt="{ root: { 'aria-labelledby': `${id}-title` } }">
		<template #container="{ message, acceptCallback, rejectCallback }">
			<form class="flex flex-column gap-2 p-3" @submit.prevent="acceptCallback" @keydown.esc.stop="rejectCallback">
				<label :id="`${id}-title`" :for="id" class="font-semibold">{{ message.message }}</label>
				<small :id="`${id}-hint`">Enter a setting as: <code>name=value</code></small>
				<!-- <small :id="`${id}-error`" aria-live="polite">{{ invalid ? 'Setting format is e.g.: name=1' : '' }}</small> -->
				<InputText
					:id="id"
					v-model="setting"
					name="setting"
					:pattern="pattern"
					:invalid="invalid"
					:aria-invalid="invalid"
					:aria-describedby="invalid ? `${id}-hint ${id}-error` : `${id}-hint`"
					autocomplete="off"
					spellcheck="false"
					autofocus
					required
					@invalid="attempted = true"
				/>
				<div class="flex justify-content-end gap-2">
					<Button type="button" label="Cancel" severity="secondary" size="small" @click="rejectCallback" />
					<Button type="submit" label="Add" size="small" />
				</div>
			</form>
		</template>
	</ConfirmPopup>
</template>
