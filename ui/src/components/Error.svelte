<script lang="ts">

    type Props = {
        message: string
    }

    let { message }: Props = $props()

</script>

<div class="card">
    <div class="error">{message}</div>
</div>

<style>
    .card {
        margin-top: 8px;
        display: grid;
        grid-template-rows: auto auto;
        gap: 16px;
    }
</style>