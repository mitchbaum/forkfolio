<script lang="ts">
	import logoSimple from '$lib/assets/logo-simple.svg';
</script>
<div class="container">
    <div class="titleContainer">
        <div class="title">Forkfoli</div>
        <img src={logoSimple} alt="logo" class="logo" />
    </div>
    <button>
        <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-smartphone-icon lucide-smartphone"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>    
        View in App
    </button>

</div>
<style>
    .container {
        display: grid;
        justify-items: left;
        grid-template-columns: auto auto;
        align-items: center;
        justify-content: space-between;
        background-color: var(--light-bg);
        height: var(--nav-height);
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

    /* iPhone SE */
    @media (max-width: 640px) {
        .container {
            position: sticky;
            top: 0;
        }
        .title {
            font-size: 14pt;
        }
        .logo {
            height: 22px;
            margin-bottom: 3px;
        }
      
    }
</style>