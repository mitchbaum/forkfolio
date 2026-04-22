<script lang="ts">
    import icon, { Icon } from "svelte-awesome"
    import spinner from "svelte-awesome/icons/spinner"

</script>
<div class="card">
    <div class="loading"><Icon data={spinner} pulse /> Loading Forked Recipe...</div>
</div>

<style>
    .card {
        margin-top: 8px;
        display: grid;
        grid-template-rows: auto auto;
    }
    .loading {
        display: flex;
        align-items: center;
        gap: 6px;
    }
</style>