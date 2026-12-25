import { enableAutoUnmount, mount } from '@vue/test-utils';
import Button from 'primevue/button';
import PrimeVue from 'primevue/config';
import ConfirmationService from 'primevue/confirmationservice';
import InputText from 'primevue/inputtext';
import MultiSelect from 'primevue/multiselect';
import Textarea from 'primevue/textarea';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { nextTick } from 'vue';
import AddNewSetting from '../src/components/AddNewSetting.vue';
import MetadataEditor from '../src/components/MetadataEditor.vue';
import { SclPuzzle } from '../src/sclpuzzle';

enableAutoUnmount(afterEach);

const global = {
	plugins: [PrimeVue, ConfirmationService],
	components: { InputText, Textarea, Button, MultiSelect },
	stubs: {
		Dialog: { template: '<div><slot /><slot name="footer" /></div>' },
	},
};

function makeModel() {
	return {
		metadata: { title: 'Original', author: '', rules: '', solution: '123', msgcorrect: '', settings: {test: 1} },
		dialogVisible: true,
		sourcePuzzle: new SclPuzzle(1, 1),
	};
}

describe('MetadataEditor', () => {
	test('edits and saves the supplied model, including updated settings', async () => {
		const model = makeModel();
		const wrapper = mount(MetadataEditor, { global, props: { modelValue: { ...model, dialogVisible: false } } });
		await wrapper.setProps({ modelValue: model });
		const settings = wrapper.getComponent(MultiSelect);
		expect(settings.props('modelValue')).toEqual(['test=1']);

		await wrapper.get('#title').setValue('NewTitle');
		await wrapper.get('#author').setValue('NewAuthor');
		await wrapper.get('#rules').setValue('NewRules');
		await wrapper.get('#msgcorrect').setValue('NewMsgCorrect');
		settings.vm.$emit('update:modelValue', ['test=2', 'nogrid=1']);
		await nextTick();
		expect(model.metadata.settings).toEqual({ test: 1 });
		await wrapper.get('button[aria-label="Save"]').trigger('click');

		expect(model.metadata.title).toBe('NewTitle');
		expect(model.metadata.author).toBe('NewAuthor');
		expect(model.metadata.rules).toBe('NewRules');
		expect(model.metadata.msgcorrect).toBe('NewMsgCorrect');
		expect(model.metadata.solution).toBe('123');
		expect(model.metadata.settings).toEqual({ test: '2', nogrid: '1' });
		expect(model.dialogVisible).toBe(false);
		expect(wrapper.emitted('update')).toEqual([[model]]);
	});

	test('validates, adds, and selects a custom setting without duplicates', async () => {
		const wrapper = mount(MetadataEditor, {
			attachTo: document.body,
			global,
			props: { modelValue: makeModel() },
		});
		const multiSelect = wrapper.getComponent(MultiSelect);
		const combobox = multiSelect.get('[role="combobox"]');

		async function openPopup() {
			await combobox.trigger('keydown', { code: 'ArrowDown' });
			const addSetting = wrapper.getComponent(AddNewSetting);
			await addSetting.get('button').trigger('click');
			const popup = document.querySelector<HTMLElement>('[role="alertdialog"]')!;
			const input = popup.querySelector<HTMLInputElement>('input')!;
			const submit = popup.querySelector<HTMLButtonElement>('button[type="submit"]')!;
			return { addSetting, popup, input, submit };
		}

		async function enterSetting(input: HTMLInputElement, setting: string) {
			input.value = setting;
			input.dispatchEvent(new Event('input', { bubbles: true }));
			await nextTick();
		}

		const { addSetting, popup, input, submit } = await openPopup();
		expect(input.getAttribute('aria-invalid')).toBe('false');
		for (const malformed of ['', 'custom', '=1', 'custom=   ', 'custom name=1']) {
			await enterSetting(input, malformed);
			submit.click();
			await nextTick();
			expect(input.getAttribute('aria-invalid')).toBe('true');
			expect(popup.isConnected).toBe(true);
			expect(addSetting.emitted('newsetting')).toBeUndefined();
		}
		await enterSetting(input, 'custom=1');
		submit.click();
		await nextTick();
		expect(addSetting.emitted('newsetting')).toEqual([['custom=1']]);
		expect(multiSelect.props('options')).toContain('custom=1');
		expect(multiSelect.props('modelValue')).toEqual(['custom=1']);
		expect(popup.isConnected).toBe(false);
		await vi.waitFor(() => expect(combobox.attributes('aria-expanded')).toBe('false'));

		const reopened = await openPopup();
		expect(reopened.input.value).toBe('');
		await enterSetting(reopened.input, 'custom=1');
		reopened.submit.click();
		await nextTick();
		expect((multiSelect.props('options') as string[]).filter((setting) => setting === 'custom=1')).toHaveLength(1);
		expect(multiSelect.props('modelValue')).toEqual(['custom=1']);
	});
});
