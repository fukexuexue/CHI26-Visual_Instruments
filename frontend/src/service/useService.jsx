import { useCallback } from "react";
const API_BASE = "/api";


export default function useService() {

    const generate = useCallback(async ({ mode, screenshot, figure_name,object_list,full_text,sketch_node,text_node}) => {
        const res = await fetch(`${API_BASE}/generate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode, screenshot, figure_name,object_list,full_text,sketch_node,text_node }),
        });
        return res.json();
    }, []);


    const combine = useCallback(async ({ screenshot, figure_names, object_list,full_text }) => {
        const res = await fetch(`${API_BASE}/combine_image`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ screenshot, figure_names, object_list,full_text }),
        });
        return res.json();
    }, []);


    const extract = useCallback(async ({ screenshot, figure_name, full_text, object_list }) => {
        const res = await fetch(`${API_BASE}/extract`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ screenshot, figure_name,full_text, object_list }),
        });
        return res.json();
    }, []);


    const filter = useCallback(async ({ figure_name, type,object_list,full_text }) => {
        const res = await fetch(`${API_BASE}/filter`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ figure_name, type,object_list,full_text }),
        });
        return res.json();
    }, []);


    const changePerspective = useCallback(async ({ figure_name, type,object_list,full_text }) => {
        const res = await fetch(`${API_BASE}/change_perspective`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ figure_name, type,object_list,full_text}),
        });
        return res.json();
    }, []);

    const changeText = useCallback(async ({ new_text,object_list }) => {
        const res = await fetch(`${API_BASE}/change_text`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ new_text,object_list }),
        });
        return res.json();
    }, []);

    const cluster = useCallback(async ({text_pairs}) => {
        const res = await fetch(`${API_BASE}/cluster`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({text_pairs}),
        });
        return res.json();
    }, []);


    const updateGlobalSetting = useCallback(async ({global_theme,global_style}) => {
        const res = await fetch(`${API_BASE}/update_global_setting`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({global_theme,global_style}),
        });
        return res.json();
    }, []);

    return {
        generate,
        extract,
        combine,
        filter,
        changePerspective,
        changeText,
        cluster,
        updateGlobalSetting
    };
}
