<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { useAppState } from '@/stores/appState';
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue';
import Prism from 'prismjs';
//import '@/prism/theme/prism-coy.css';
//import '@/prism/theme/prism-okaidia.css';
import '@/prism/plugins/line-highlight/prism-line-highlight';
import '@/prism/plugins/line-highlight/prism-line-highlight.css';
import { unrefElement } from '@vueuse/core';
import IconTimes from '@primeicons/vue/times';

const emit = defineEmits(['pasteNew']);
const model = defineModel({ default: '' });

const appState = useAppState();
const { input } = storeToRefs(appState);

const errorMessage = ref('');
const isJson = computed(() => {
	const is = /^\s*\{|}\s*$/.test(input.value);
	return is;
});

const isUrl = computed(() => false);

const editingElem = useTemplateRef<HTMLTextAreaElement>('editing');
const highlightingElem = useTemplateRef<HTMLPreElement>('highlighting');
const highlightingContentElem = useTemplateRef<HTMLElement>('highlighting-content');

function ClearInput() {
	// Try to clear the input and preserve undo buffer
	// execCommand is deprecated but still works in most browsers for this purpose.
	document.execCommand('selectAll', false);
	document.execCommand('delete', false);

	// When above commands failed then fallback to old behaviour, which *does* clear the undo buffer
	if (input.value !== '') {
		input.value = '';
	}

	unrefElement(editingElem)!.focus();
}

onMounted(() => {
	addEventListener('load', () => {
		// Restore syntax highlighting/
		// Update reactive input variable with pre-filled browser data.
		// E.g. after page duplication or reactivation from sleep.
		input.value = unrefElement(editingElem)!.value ?? '';
	});

	// Attach resizer
	const resizeObserver = new ResizeObserver(entries => {
		for (const entry of entries) {
			const bbs = entry.borderBoxSize[0];
			const style = highlightingElem.value?.style;
			if (style) {
				style.height = bbs.blockSize + 'px';
				style.width = bbs.inlineSize + 'px';
				const clearbutton = document.querySelector('#clearbutton')! as HTMLElement;
				clearbutton.style.left = bbs.inlineSize - 20 + 'px';
			}
		}
	});
	resizeObserver.observe(document.querySelector('#editing')!);

	watch(
		input,
		() => {
			update(input.value);
			sync_scroll();
		},
		{ immediate: true },
	);

	watch(isJson, newValue => {
		// Toggle json syntax editor
		highlightingElem.value!.classList.toggle('language-none', !newValue);
		highlightingElem.value!.classList.toggle('language-json', newValue);
		highlightingContentElem.value!.classList.toggle('language-none', !newValue);
		highlightingContentElem.value!.classList.toggle('language-json', newValue);

		const textarea = document.querySelector('#editing') as HTMLTextAreaElement;
		textarea.style['minHeight'] = isJson.value ? '30rem' : '5rem';

		// clear syntax editor related UI
		if (!newValue) {
			errorMessage.value = '';
			highlightingContentElem.value!.innerHTML = '';
			Prism.highlightElement(highlightingContentElem.value!);
		}
	});
});

function PasteDetected(e: any) {
	// Detect paste event which replaces all content.
	// This can be used for setting focus to 'Convert' button when new content is pasted.
	// This allows the user to immediately press the 'enter' key to convert.
	const textarea = e.target as HTMLTextAreaElement;
	if (textarea.selectionStart == 0 && textarea.selectionEnd == textarea.value.length) {
		emit('pasteNew');
	}
}

// Based on this article:
// https://css-tricks.com/creating-an-editable-textarea-that-supports-syntax-highlighted-code/

function update(text: string) {
	//console.log('update(text):', text);
	if (!isJson.value) return;

	// Handle final newlines (see article)
	if (text[text.length - 1] == '\n') {
		text += ' ';
	}
	// Update code
	highlightingContentElem.value!.innerHTML = text.replace(new RegExp('&', 'g'), '&amp;').replace(new RegExp('<', 'g'), '&lt;'); /* Global RegExp */
	try {
		errorMessage.value = '';
		JSON.parse(text);
		highlightingElem.value!.removeAttribute('data-line');
	} catch (ex: any) {
		if (ex.name == 'SyntaxError') {
			//console.log(ex);
			const message = ex.message;
			errorMessage.value = message;
			const match = message.match(/at position (?<position>\d+) \(line (?<line>\d+) column (?<column>\d+)/);
			if (match) {
				// console.log(match);
				const line = match.groups.line;
				highlightingElem.value!.setAttribute('data-line', line);
			} else {
				highlightingElem.value!.removeAttribute('data-line');
			}
		}
	}

	Prism.highlightElement(highlightingContentElem.value!);
}

function sync_scroll(_?: Event) {
	const element = document.querySelector('#editing') as HTMLTextAreaElement;
	/* Scroll result to scroll coords of event - sync with textarea */
	highlightingElem.value!.scrollTop = element.scrollTop;
	highlightingElem.value!.scrollLeft = element.scrollLeft;
}

function check_tab(event: KeyboardEvent) {
	const element = event.target as HTMLTextAreaElement;
	//console.log(event);
	if (event.key == 'Tab') {
		/* Tab key pressed */
		event.preventDefault(); // stop normal

		// document.execCommand is depreciated. But the alternative below does not record undo.
		document.execCommand('insertText', false, '\t');
		//let code = element.value;
		// let before_tab = code.slice(0, element.selectionStart); // text before tab
		// let after_tab = code.slice(element.selectionEnd, element.value.length); // text after tab
		// let cursor_pos = element.selectionStart + 1; // where cursor moves after tab - moving forward by 1 char to after tab
		// element.value = before_tab + "\t" + after_tab; // add tab char
		// // move cursor
		// element.selectionStart = cursor_pos;
		// element.selectionEnd = cursor_pos;
		update(element.value); // Update text to include indent
	}
}

Prism.languages.json = {
	property: {
		pattern: /(^|[^\\])"(?:\\.|[^\\"\r\n])*"(?=\s*:)/,
		lookbehind: true,
		greedy: true,
	},
	string: {
		pattern: /(^|[^\\])"(?:\\.|[^\\"\r\n])*"(?!\s*:)/,
		lookbehind: true,
		greedy: true,
	},
	comment: {
		pattern: /\/\/.*|\/\*[\s\S]*?(?:\*\/|$)/,
		greedy: true,
	},
	number: /-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b/i,
	punctuation: /[{}[\],]/,
	operator: /:/,
	boolean: /\b(?:false|true)\b/,
	null: {
		pattern: /\bnull\b/,
		alias: 'keyword',
	},
};
Prism.languages.uri = {
	scheme: {
		pattern: /^[a-z][a-z0-9+.-]*:/im,
		greedy: true,
		inside: {
			'scheme-delimiter': /:$/,
		},
	},
	fragment: {
		pattern: /#[\w\-.~!$&'()*+,;=%:@/?]*/,
		inside: {
			'fragment-delimiter': /^#/,
		},
	},
	query: {
		pattern: /\?[\w\-.~!$&'()*+,;=%:@/?]*/,
		inside: {
			'query-delimiter': {
				pattern: /^\?/,
				greedy: true,
			},
			'pair-delimiter': /[&;]/,
			pair: {
				pattern: /^[^=][\s\S]*/,
				inside: {
					key: /^[^=]+/,
					value: {
						pattern: /(^=)[\s\S]+/,
						lookbehind: true,
					},
				},
			},
		},
	},
	authority: {
		pattern: RegExp(
			/^\/\//.source +
				// [ userinfo "@" ]
				/(?:[\w\-.~!$&'()*+,;=%:]*@)?/.source +
				// host
				('(?:' +
					// IP-literal
					/\[(?:[0-9a-fA-F:.]{2,48}|v[0-9a-fA-F]+\.[\w\-.~!$&'()*+,;=]+)\]/.source +
					'|' +
					// IPv4address or registered name
					/[\w\-.~!$&'()*+,;=%]*/.source +
					')') +
				// [ ":" port ]
				/(?::\d*)?/.source,
			'm',
		),
		inside: {
			'authority-delimiter': /^\/\//,
			'user-info-segment': {
				pattern: /^[\w\-.~!$&'()*+,;=%:]*@/,
				inside: {
					'user-info-delimiter': /@$/,
					'user-info': /^[\w\-.~!$&'()*+,;=%:]+/,
				},
			},
			'port-segment': {
				pattern: /:\d*$/,
				inside: {
					'port-delimiter': /^:/,
					port: /^\d+/,
				},
			},
			host: {
				pattern: /[\s\S]+/,
				inside: {
					'ip-literal': {
						pattern: /^\[[\s\S]+\]$/,
						inside: {
							'ip-literal-delimiter': /^\[|\]$/,
							'ipv-future': /^v[\s\S]+/,
							'ipv6-address': /^[\s\S]+/,
						},
					},
					'ipv4-address': /^(?:(?:[03-9]\d?|[12]\d{0,2})\.){3}(?:[03-9]\d?|[12]\d{0,2})$/,
				},
			},
		},
	},
	path: {
		pattern: /^[\w\-.~!$&'()*+,;=%:@/]+/m,
		inside: {
			'path-separator': /\//,
		},
	},
};
Prism.languages.url = Prism.languages.uri;
</script>

<!-- ====================================================================== -->

<template>
	<div class="relative">
		<Button outlined id="clearbutton" class="px-1! py-0!" v-show="input" @click="ClearInput">
			<IconTimes :size="22"/>
		</Button>
		<div>
			<div v-if="errorMessage" inert class="error-message">
				<span>{{ errorMessage }}</span>
			</div>
			<Textarea
				:class="{ 'language-json': isJson, 'language-url': isUrl }"
				id="editing"
				ref="editing"
				spellcheck="false"
				v-model="model"
				rows="10"
				cols="120"
				placeholder="https://"
				@scroll="sync_scroll"
				@keydown="check_tab"
				@paste="PasteDetected"
			>
			</Textarea>
			<pre id="highlighting" inert ref="highlighting">
				<code ref="highlighting-content"></code>
			</pre>
		</div>
	</div>
</template>

<!-- ====================================================================== -->

<style scoped>
:deep() {
	--textarea-width: var(--app-width, 70rem);
}

textarea {
	margin-top: 0 !important;
	resize: both;
	width: min(var(--textarea-width), 100%);
	min-height: 3rem;
	word-break: break-all;
}

#highlighting {
	border: 1px solid transparent; /* same border as textarea */
	z-index: 0;
	visibility: hidden;
}

#clearbutton {
	position: absolute;
	top: 0.5rem;
	left: min(var(--textarea-width), 100%);
	translate: -2.5rem;
	z-index: 2;
}

.error-message {
	position: absolute;
	top: -0.5rem;
	left: 0rem;
	font-size: 1rem;
	width: min(var(--textarea-width), 100%);
	z-index: 2;
}
.error-message > span {
	margin-right: 3.5rem;
	background-color: #ffdddd;
	border: 2px solid red;
	padding: 0px 5px;
	float: right;
}
.my-app-dark .error-message > span {
	background-color: #600000;
}

/* Please see the article */
#editing,
#highlighting {
	/* Both elements need the same text and space styling so they are directly on top of each other */
	margin-top: 0.1rem;
	padding: 6px;
	width: min(var(--textarea-width), 100%);
	height: 150px;
}

#editing,
#highlighting,
#highlighting * {
	/* Also add text styles to highlighing tokens */
	font-size: 0.9rem;
	font-family: monospace;
	line-height: 1.5;
	tab-size: 2;
}

/* #highlighting, */
#editing {
	/* In the same place */
	position: absolute; /*ML TEMP*/
	top: 0;
	left: 0;
}

/* Move the textarea in front of the result */

#editing {
	z-index: 1;
}

#editing[class*='language-'] + #highlighting {
	visibility: visible;
}

/* Make textarea almost completely transparent */

#editing[class*='language-'] {
	color: #0001;
	background: transparent;
	caret-color: black; /* Or choose your favourite color */
}

.my-app-dark #editing[class*='language-'] {
	color: #fff1;
	caret-color: white; /* Or choose your favourite color */
}

/* Can be scrolled */
#editing[class*='language-'],
#highlighting {
	white-space: nowrap; /*ML TEMP*/ /* Allows textarea to scroll horizontally */
}

/* No resize on textarea */
/* #editing {
	resize: none;
} */
</style>
