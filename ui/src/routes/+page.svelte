

<script lang="ts">
    import Navbar from "../components/Navbar.svelte";
    import downloadSvg from "$lib/assets/download.svg"
</script>

<Navbar />
<div class="card">
    <div class="disclaimer">Get the Forkfolio iPhone app here!</div>
    <img src={downloadSvg} alt="download" class="download" />
</div>

<style>
    .card {
        margin-top: 8px;
        display: grid;
        grid-template-rows: auto auto;
        gap: 16px;
    }
    img {
        cursor: pointer; 
    }

    /* iPhone SE */
    @media (max-width: 640px) {
        .card {
            margin-top: 16px;
            gap: 8px
        }

    }

</style>
