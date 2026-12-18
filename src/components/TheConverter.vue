<script setup lang="ts">
import { storeToRefs } from 'pinia';
import TheAppFooter from '@/components/TheAppFooter.vue';
import TextareaSyntax from '@/components/TextareaSyntax.vue';
import SvgSpinners90RingWithBg from '@/components/SvgSpinners90RingWithBg.vue';
import { useAppState, type AppAction } from '@/stores/appState';
import { useClipboard, unrefElement } from '@vueuse/core';
import { ConverterFlags, type FlagName } from '@/converter-flags';

import { useToast } from 'primevue/usetoast';
import { useUniqueToast } from '@/composables/useUniqueToast';
import { onMounted, ref, watch } from 'vue';
import MetadataEditor from './MetadataEditor.vue';
import type { MetadataState } from '@/edit-metadata';
import { getMetadata, updateMetadata } from '@/edit-metadata';
import stringifyPretty from 'json-stringify-pretty-compact';
import { gtag } from '@/gtag.js';
import { ConverterError } from '@/converter-error.ts';
import { actionCreateURL, actionCreateShortURL, actionConvertToJson, actionEditMetadata, makeUrl } from '@/puzzel-actions.ts';
import { convertInputToPuzzleId } from '@/puzzle-converter.ts';
import type { SclPuzzle } from '@/sclpuzzle.ts';

const appState = useAppState();
const { converterTargets } = appState;
const { selectedAction, selectedTarget, selectedFlags, isConverting, input, outputUrl, metadataState } = storeToRefs(appState);
const prettyFormat = (obj: unknown) => stringifyPretty(obj, { maxLength: 150 });

function onUpdateMetadata(newMetadata: MetadataState) {
	const { sourcePuzzle, metadata } = newMetadata;
	updateMetadata(sourcePuzzle, metadata);
	appState.input = prettyFormat(sourcePuzzle);
	gtag('event', 'save_metadata');
}

onMounted(async () => {
	const uri = window.location.search.substring(1);
	const hash = window.location.hash.substring(1);
	const urlParams = new URLSearchParams(uri);
	const url = urlParams.get('url') && window.location.href.split('url=', 2)[1];
	const testMode = urlParams.get('test');
	const port = urlParams.get('port') || testMode;

	if (port) {
		const portNr = Number(port) > 0 ? Number(port) : 5173;
		appState.addConverterTarget(`http://127.0.0.1:${portNr}/sudoku.html?puzzleid=`);
	}

	if (url) {
		gtag('event', 'convert_from_url');
		appState.input = url;
	} else if (hash && hash.length > 25) {
		gtag('event', 'convert_redirect_hash');
		appState.input = hash;
		const puzzleId = await convertInputToPuzzleId(appState.input, converterFlags.getFlagValues());
		const newUrl = makeUrl(puzzleId);
		window.open(newUrl, '_self');
	} else if (testMode) {
		gtag('event', 'testmode');
		appState.testMode = true;
		if (appState.input === '') {
			appState.input = localStorage.getItem('testurl') ?? '';
		}
	}

	// /// TEST Metadata Editor
	// const sourcePuzzle = {} as SclPuzzle;
	// const metadata = getMetadata(sourcePuzzle);
	// metadata.title = 'TEST TITLE';
	// metadata.author = 'TEST AUTHOR';
	// metadata.rules = 'TEST RULES';
	// metadata.settings = { nogrid: 1 };
	// appState.metadataState = { sourcePuzzle, metadata, dialogVisible: true };
});

interface AppActionItem {
	name: string;
	value: AppAction;
	disabled?: boolean;
}

const converterActions: AppActionItem[] = [
	{ name: 'Open in new tab', value: 'open' },
	{ name: 'Create URL', value: 'create-url' },
	{ name: 'Generate Short URL', value: 'create-short-url' },
	{ name: '──────────', value: '-', disabled: true },
	{ name: 'Convert to JSON', value: 'convert-tojson' },
	{ name: 'Edit Metadata', value: 'edit-metadata' },
];

selectedAction.value = converterActions[0].value;
selectedTarget.value = converterTargets[0].value;

const flagDescriptions = ConverterFlags.FlagDescriptions();
const converterFlags = new ConverterFlags();

const btnConvert = ref<HTMLButtonElement>(null!);
const outputTextArea = ref<HTMLTextAreaElement>(null!);

watch(outputUrl, () => {
	if (appState.outputUrl) {
		unrefElement(outputTextArea)?.focus();
	}
});

InitConverterOptions();

function InitConverterOptions() {
	converterFlags.obtain();
	const flagValues = converterFlags.getFlagValues();
	selectedFlags.value = (Object.keys(flagValues) as FlagName[]).filter(key => flagValues[key]);
}

const toast = useUniqueToast(useToast());

function sleep(ms: number): Promise<void> {
	return new Promise(resolve => setTimeout(resolve, ms));
}

async function onConvertPuzzle() {
	try {
		isConverting.value = true;
		if (appState.testMode) localStorage.setItem('testurl', appState.input);

		const converterFlags = new ConverterFlags();
		converterFlags.setFlagValues(appState.selectedFlags as FlagName[]);
		converterFlags.persist();

		//
		// Convert input to puzzleid
		//
		const puzzleId = await convertInputToPuzzleId(appState.input, converterFlags.getFlagValues());
		if (!puzzleId) {
			throw new ConverterError('Not a recognized puzzle URL');
		}

		gtag('event', 'convert_puzzle', {
			action: appState.selectedAction,
			destination: appState.selectedTarget,
			settings_visible: appState.settingsVisible,
		});

		//
		// Dispatch action on puzzleid
		//
		switch (selectedAction.value) {
			case 'create-url':
				{
					await actionCreateURL(puzzleId);
				}
				break;
			case 'create-short-url':
				{
					await actionCreateShortURL(puzzleId);
				}
				break;
			case 'edit-metadata':
				{
					await actionEditMetadata(puzzleId);
				}
				break;
			case 'convert-tojson':
				{
					await actionConvertToJson(puzzleId);
				}
				break;
			case 'open':
			default:
				{
					window.open(makeUrl(puzzleId), '_blank');
				}
				break;
		}
		await sleep(150);
	} catch (err: unknown) {
		if (err instanceof ConverterError) {
			const summary = err.message.includes('JSON') ? 'JSON Syntax Error' : 'Something went wrong';
			toast.add({ severity: err.severity ?? 'error', summary, detail: err.message, life: 6000 });
		} else if (err instanceof Error) {
			toast.add({ severity: 'error', summary: 'Something went wrong', detail: err.message, life: 6000 });
		} else {
			toast.add({ severity: 'error', summary: 'Unrecognized error', detail: err, life: 6000 });
		}
	} finally {
		isConverting.value = false;
	}
}

function OpenUrl() {
	window.open(appState.outputUrl, '_blank');
}

async function CopyUrlToClipboard() {
	const clipboard = useClipboard({ legacy: true });
	await clipboard.copy(appState.outputUrl);
	toast.add({ severity: 'info', summary: 'Generated URL copied to clipboard', life: 5000 });
}

// Set focus to 'Convert' button when new content is pasted.
// This allows the user to immediately press the 'enter' key to convert.
function PasteNew(_: any) {
	window.setTimeout(function () {
		unrefElement(btnConvert)?.focus();
	}, 1);
}
</script>

<!-- ====================================================================== -->

<template>
	<div id="appmain" class="flex flex-column gap-2 m-3 text-lg">
		<div class="flex flex-column relative">
			<span> <b>Penpa+</b>, <b>f-puzzles</b>, <b>SudokuPad</b> or <b>tinyurl.com</b> URL or JSON </span>
			<TextareaSyntax v-model="input" @paste-new="PasteNew"></TextareaSyntax>
		</div>
		<div class="flex justify-content-start flex-wrap align-items-center">
			<label class="mr-2">Open in</label>
			<Select
				v-model="selectedTarget"
				:options="converterTargets"
				optionLabel="name"
				optionValue="value"
				option-disabled="disabled"
				checkmark
				placeholder="Select destination"
			/>

			<label class="ml-3 mr-2">Action</label>
			<Select
				v-model="selectedAction"
				:options="converterActions"
				optionLabel="name"
				optionValue="value"
				option-disabled="disabled"
				checkmark
				placeholder="Select an Action"
			/>
			<Button ref="btnConvert" class="ml-3" :loading="isConverting" @click="() => onConvertPuzzle()" :disabled="!input">
				<div v-if="isConverting" class="flex align-items-center mx-0">
					Converting... &nbsp;
					<SvgSpinners90RingWithBg class="pi-spin" />
				</div>
				<div v-else class="flex align-items-center">Convert Puzzle</div>
			</Button>
		</div>

		<div v-show="selectedAction == 'create-url' || selectedAction == 'create-short-url' || outputUrl" class="flex flex-column gap-1">
			<span> Generated URL </span>
			<Textarea
				ref="outputTextArea"
				class="text-sm p-1 shadow-2"
				spellcheck="false"
				readonly
				v-model="outputUrl"
				rows="4"
				cols="120"
				placeholder=""
			></Textarea>
			<div class="flex h-4rem">
				<div>
					<Button label="Open URL" @click="OpenUrl" :disabled="!outputUrl" class="my-2"></Button>
				</div>
				<div>
					<Button
						icon-pos="right"
						icon="pi pi-copy"
						label="Copy URL to clipboard"
						@click="CopyUrlToClipboard"
						:disabled="!outputUrl"
						class="my-2 ml-3"
					></Button>
				</div>
			</div>
		</div>

		<MetadataEditor v-model="metadataState" @update="onUpdateMetadata" />

		<div v-if="appState.settingsVisible || appState.testMode">
			<Fieldset legend="Converter Options" class="shadow-2">
				<div class="card flex justify-content-start">
					<div class="flex flex-column gap-1">
						<div v-for="category of flagDescriptions.filter(flag => !flag.hidden)" :key="category.key" class="flex align-items-center">
							<Checkbox v-model="selectedFlags" :inputId="category.key" name="category" :value="category.key" class="h-3" />
							<label :for="category.key" class="pl-2">{{ category.title }}</label>
						</div>
					</div>
				</div>
			</Fieldset>
		</div>
		<div v-else class="my-5"></div>

		<TheAppFooter />
	</div>
</template>

<!-- ====================================================================== -->

<style scoped>
#appmain {
	max-width: min(55rem, 100%);
}

.p-checkbox {
	scale: 0.8; /* Make checkbox smaller */
}
</style>

<style>
.p-select-list-container {
	max-height: 20rem !important; /* Prevent scroll in Action dropdown */
}
</style>
