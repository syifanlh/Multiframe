(function(global) {
    let client;

    function getClient() {
        const config = global.MULTIFRAME_SUPABASE_CONFIG;
        if (!config || !global.supabase || !global.supabase.createClient) {
            throw new Error("Konfigurasi Supabase belum tersedia untuk memuat paket.");
        }
        if (!client) client = global.supabase.createClient(config.url, config.publishableKey);
        return client;
    }

    async function list() {
        const result = await getClient()
            .from("packages")
            .select("*")
            .order("sort_order", { ascending: true })
            .order("name", { ascending: true });
        if (result.error) throw result.error;
        return result.data || [];
    }

    function subscribe(onChange) {
        const channel = getClient()
            .channel("multiframe-packages-" + Math.random().toString(36).slice(2))
            .on("postgres_changes", {
                event: "*",
                schema: "public",
                table: "packages"
            }, onChange)
            .subscribe(function(status, error) {
                if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
                    console.error("Gagal menyambungkan pembaruan paket realtime:", error || status);
                }
            });
        return function() { getClient().removeChannel(channel); };
    }

    global.MultiFramePackageService = {
        getClient: getClient,
        list: list,
        subscribe: subscribe
    };
}(window));
