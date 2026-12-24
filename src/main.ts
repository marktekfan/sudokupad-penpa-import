import './style.css';
import 'primeicons/primeicons.css';

import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';

const pinia = createPinia();
const app = createApp(App);
app.use(pinia);

 import Tooltip from 'primevue/tooltip';

import PrimeVue from 'primevue/config';
import Aura from '@primeuix/themes/aura';

import { palette, definePreset } from '@primeuix/themes';
import { useStorage } from '@vueuse/core';

const appPalette = useStorage<string>('palette', 'amber');
const MyPreset = definePreset(Aura, {
	semantic: {
		primary: palette(`{${appPalette.value}}`),
	},
});

app.use(PrimeVue, {
	// Default theme configuration
	theme: {
		preset: MyPreset,
		options: {
			prefix: 'p',
			darkModeSelector: '.my-app-dark',
			cssLayer: false,
		},
	},
	license:
		/* LICENSE KEY *∕                          																																																			   */ 'eyJpZCI6IjAwYzg1NTY1LTM1NzYtNDkzMi04Zjg3LTMyZjgxN2Q4Y2Q3NSIsInByb2R1Y3QiOiJwcmltZXVpIiwidGllciI6ImNvbW11bml0eSIsInR5cGUiOiJkZXYiLCJpYXQiOjE3OTc5NTMzMDUsImV4cCI6MTgyOTQ4OTMwNX0.aRVKvZ6Yf3Ij7erdgtsQEHPPvQEdcA9uIozlCIsO7G45mHDFiOFgjSfbTZtGVerWNNwuyLdcb1viM-owdA0bBg',
});

import ConfirmationService from 'primevue/confirmationservice';
app.use(ConfirmationService);

import ToastService from 'primevue/toastservice';
app.use(ToastService);

app.directive('tooltip', Tooltip);

// app.component('Button', Button);
// app.component('Checkbox', Checkbox);
// app.component('ConfirmPopup', ConfirmPopup);
// app.component('Dialog', Dialog);
// app.component('Drawer', Drawer);
// app.component('Fieldset', Fieldset);
// app.component('InputText', InputText);
// app.component('Menu', Menu);
// app.component('MultiSelect', MultiSelect);
// app.component('Select', Select);
// app.component('Textarea', Textarea);
// app.component('Toast', Toast);
// app.component('ToggleSwitch', ToggleSwitch);
// app.component('Toolbar', Toolbar);

app.mount('#app');
