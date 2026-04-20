<script lang="ts">
	import logoSimple from '$lib/assets/logo-simple.svg';
</script>
<div class="container">
<div class="titleContainer">
    <div class="title">Forkfoli</div>
    <img src={logoSimple} alt="logo" class="logo" />
</div>
</div>
<style>
    .container {
        display: grid;
        justify-items: center;
        padding: 5px;
    }

    .titleContainer {
        display: grid;
        grid-template-columns: auto auto;
        align-items: end;
        column-gap: 1px;

    }
    .title {
        font-family: 'Gloock', serif;
        color: var(--brown);
        font-size: 20pt;
    }
    .logo {
        height: 34px;
        vertical-align: middle;
        margin-bottom: 5px;
    }

</style>