import { useAppearance } from '@/composables/useAppearance';
import type { MetadataState } from '@/edit-metadata';
import { useStorage } from '@vueuse/core';
import { defineStore } from 'pinia';
import { ref } from 'vue';

export type AppAction = 'open' | 'create-url' | 'create-short-url' | 'convert-tojson' | 'edit-metadata' | '-';

export const useAppState = defineStore('AppState', () => {
	const errorMessage = ref('');
	const input = ref('');
	const outputUrl = ref('');
	const isConverting = ref(false);
	const selectedTarget = ref('');
	const selectedAction = ref<AppAction>('open');
	const selectedFlags = ref<string[]>([]);
	const testMode = ref(false);
	const metadataState = ref<MetadataState>();

	const settingsVisible = useStorage('settingsVisible', false);

	const converterTargets = [
		{ name: 'sudokupad.app', value: 'https://sudokupad.app/' },
		{ name: 'beta.sudokupad.app', value: 'https://beta.sudokupad.app/' },
		{ name: 'alpha.sudokupad.app', value: 'https://alpha.sudokupad.app/' },
		{ name: "Don't create ShortID", value: 'https://sudokupad.app/scf?puzzleid=' },
	];

	function addConverterTarget(domain: string, name: string = '') {
		if (!name) name = domain;
		converterTargets.push({ name, value: domain });
	}

	const appearance = useAppearance();

	return {
		errorMessage,
		input,
		outputUrl,
		isConverting,
		selectedTarget,
		selectedAction,
		selectedFlags,

		testMode,

		metadataState,

		settingsVisible,
		appearance,

		converterTargets,
		addConverterTarget,

		scrolled: ref(false),
	};
});
