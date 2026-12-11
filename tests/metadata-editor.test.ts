import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { describe, expect, test } from 'vitest';
import MetadataEditor from '../src/components/MetadataEditor.vue';
import { SclPuzzle } from '../src/sclpuzzle';

const global = {
	stubs: {
		Dialog: { template: '<div><slot /><slot name="footer" /></div>' },
		InputText: true,
		Textarea: true,
		Button: true,
	},
};

describe('MetadataEditor', () => {
	test('edits and saves the supplied model', async () => {
		const model = {
			metadata: { title: 'Original', author: '', rules: '', solution: '123', msgcorrect: '' },
			dialogVisible: true,
			sourcePuzzle: new SclPuzzle(1, 1),
		};
		const wrapper = mount(MetadataEditor, { global, props: { modelValue: model } });
		(wrapper.findComponent('#title') as VueWrapper).vm.$emit('update:modelValue', 'NewTitle');
		(wrapper.findComponent('#author') as VueWrapper).vm.$emit('update:modelValue', 'NewAuthor');
		(wrapper.findComponent('#rules') as VueWrapper).vm.$emit('update:modelValue', 'NewRules');
		(wrapper.findComponent('#msgcorrect') as VueWrapper).vm.$emit('update:modelValue', 'NewMsgCorrect');
		await wrapper.findAllComponents({ name: 'Button' })[1].trigger('click');

		expect(model.metadata.title).toBe('NewTitle');
		expect(model.metadata.author).toBe('NewAuthor');
		expect(model.metadata.rules).toBe('NewRules');
		expect(model.metadata.msgcorrect).toBe('NewMsgCorrect');
		expect(model.metadata.solution).toBe('123');
		expect(model.dialogVisible).toBe(false);
		expect(wrapper.emitted('update')?.[0][0]).toMatchObject({ value: model });
	});
});
