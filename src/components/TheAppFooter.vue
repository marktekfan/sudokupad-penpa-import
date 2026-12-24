<script setup lang="ts">
import DiscordIcon from './DiscordIcon.vue';
import EmailIcon from './EmailIcon.vue';
import BuyMeACoffee from './BuyMeACoffee.vue';
</script>

<template>
	<section class="credits select-text space-y-2 mt-5">
		<div>
			<p>For any issues, questions or suggestions about this converter contact me:</p>
			<ul>
				<li>
					<DiscordIcon class="mx-3" />
					<span class="pr-2">Discord:</span><a class="select-all" href="https://discordapp.com/users/MarkTekfan" target="_blank">MarkTekfan</a>
				</li>
				<li>
					<EmailIcon class="mx-3" />
					<span class="pr-2">Email:</span><a class="select-all" href="mailto:MarkTekfan@gmail.com">MarkTekfan@gmail.com</a>
				</li>
			</ul>
		</div>
		<div>
			<span>Created by <a class="a2" href="https://discordapp.com/users/MarkTekfan" target="_blank">Mark Langezaal</a>. </span>
			<span>SudokuPad is created by <a href="https://svencodes.com" target="_blank">Sven Neumann</a></span>
		</div>

		<div class="mt-3">
			<div class="my-1">If you like what I do, you can buy me a coffee or some bits!</div>
			<div class="my-1"><span class="mr-2">BTC:</span><span class="select-all">bc1qrjgr9caqkwgyxpf4hq2vcpte7kms8ezkwpxu5a</span></div>
			<BuyMeACoffee href="https://ko-fi.com/marktekfan" />
		</div>
	</section>
</template>
