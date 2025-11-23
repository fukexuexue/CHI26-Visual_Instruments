import { create } from 'zustand';
import { addEdge, applyEdgeChanges, applyNodeChanges } from '@xyflow/react';
import DragIcon from "../assets/icons/drag.svg";
import SketchIcon from "../assets/icons/sketch.svg";
import WriteIcon from "../assets/icons/hand-writing.svg";
import TypeIcon from "../assets/icons/type.svg";
import CollageIcon from "../assets/icons/Collage.svg";
import SelectIcon from "../assets/icons/Select.png";
import GenerateIcon from "../assets/icons/Select.svg";
import HighlightIcon from "../assets/icons/highlight.svg";
import DeleteIcon from "../assets/icons/Trash.png";


// 存储 key
const STORAGE_KEY = "zustand-cache";

// ---------- 工具函数 ----------
const loadCache = () => {
    try {
        const cache = sessionStorage.getItem(STORAGE_KEY);
        return cache ? JSON.parse(cache) : {};
    } catch (err) {
        console.error("读取缓存失败", err);
        return {};
    }
};

const saveCache = (state) => {
    try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
        console.error("保存缓存失败", err);
    }
};

// ---------- 初始状态 ----------
const initialState = {
    baseURL: "http://10.33.201.75:5001",
    projectName: '',
    fullText: '',
    setting: {
        theme: "",
        style: ""
    },
    selectedContext: [],
    clusterCollapsed: true,
    clusterSelectShow: false,
    combineCollagePos: { x: 0, y: 0 },
    modeList: [
        { name: "Drag", icon: DragIcon },
        { name: "Select", icon: SelectIcon, dividerAfter: true },
        { name: "Sketch", icon: SketchIcon },
        { name: "Write", icon: WriteIcon },
        { name: "Type", icon: TypeIcon },
        { name: "Collage", icon: CollageIcon, dividerAfter: true },
        { name: "Generate", icon: GenerateIcon },
        { name: "Highlight", icon: HighlightIcon, dividerAfter: true },
        { name: "Delete", icon: DeleteIcon },
    ],
    canvasMode: 'Drag',
    edges: [],
    nodes: [],
};

// ---------- 恢复缓存 ----------
const cachedState = loadCache();

// ---------- 创建 store ----------
export const useStore = create((set, get) => ({
    ...initialState,
    ...cachedState, // 用缓存覆盖初始值

    setProjectName: (name) => set({ projectName: name }),
    setFullText: (text) => set({ fullText: text }),
    setSetting: (newSetting) => set({ setting: newSetting }),
    setSelectedContext: (newSelectedContext) => set({ selectedContext: newSelectedContext }),
    addSelectedContext: (newSelectedContext) => set({ selectedContext: [...get().selectedContext, ...newSelectedContext] }),
    setClusterCollapsed: (v) => set({ clusterCollapsed: v }),
    setClusterSelectShow: (v) => set({ clusterSelectShow: v }),
    setCombineCollagePos: (pos) => set({ combineCollagePos: pos }),
    setCanvasMode: (mode) => set({ canvasMode: mode }),

    addNodes: (newNodes) => set({ nodes: [...get().nodes, ...newNodes] }),
    onNodesChange: (changes) => set({ nodes: applyNodeChanges(changes, get().nodes) }),
    onEdgesChange: (changes) => set({ edges: applyEdgeChanges(changes, get().edges) }),
    onConnect: (connection) => set({ edges: addEdge(connection, get().edges) }),
    setNodes: (nodes) => set({ nodes }),
    setEdges: (edges) => set({ edges }),

    updateNodeText: (nodeId, text) => {
        set({
            nodes: get().nodes.map((node) =>
                node.id === nodeId ? { ...node, data: { ...node.data, text } } : node
            ),
        });
    },
    updateNodeDataById: (nodeId, data) => {
        set({
            nodes: get().nodes.map((node) =>
                node.id === nodeId ? { ...node, data } : node
            ),
        });
    },
    removeNodeById: (nodeId) => {
        set((state) => ({
            nodes: state.nodes.filter((n) => n.id !== nodeId),
            edges: state.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
        }));
    },
}));

// ---------- 监听状态变化并保存 ----------
useStore.subscribe((state) => {
    saveCache(state);
});

//
// export const useStore = create((set, get) => ({
//
//     baseURL:"http://192.168.31.101:5001",
//
//     projectName: '',
//     setProjectName: (name) => set({ projectName: name }),
//
//
//     fullText: '',
//     setFullText: (text) => set({ fullText: text }),
//
//
//     setting: {
//         theme:"",
//         style:""
//     },
//     setSetting: (newSetting) => set({ setting: newSetting }),
//
//     selectedContext: [],
//     setSelectedContext: (newSelectedContext) => set({ selectedContext: newSelectedContext }),
//     addSelectedContext: (newSelectedContext) => set({ selectedContext:  [...get().selectedContext, ...newSelectedContext] }),
//
//     clusterCollapsed: true,
//     setClusterCollapsed: (newClusterCollapsed) => set({ clusterCollapsed: newClusterCollapsed }),
//     clusterSelectShow: false,
//     setClusterSelectShow: (newClusterSelectShow) => set({ clusterSelectShow: newClusterSelectShow }),
//
//     combineCollagePos:{x:0, y:0},
//     setCombineCollagePos:(newCombineCollagePos) => set({ combineCollagePos: newCombineCollagePos }),
//
//
//     modeList: [
//         {
//             name: "Drag",
//             icon: DragIcon,
//         },
//         {
//             name: "Select",
//             icon: SelectIcon,
//             dividerAfter: true,
//         },
//         {
//             name: "Sketch",
//             icon: SketchIcon,
//         },
//         {
//             name: "Write",
//             icon: WriteIcon,
//         },
//         {
//             name: "Type",
//             icon: TypeIcon,
//         },
//         {
//             name: "Collage",
//             icon: CollageIcon,
//             dividerAfter: true,
//         },
//         {
//             name: "Generate",
//             icon: GenerateIcon,
//         },
//         {
//             name: "Highlight",
//             icon: HighlightIcon,
//             dividerAfter: true,
//         },
//         {
//             name: "Delete",
//             icon: DeleteIcon,
//         },
//     ],
//     canvasMode: 'Drag',
//     setCanvasMode: (mode) => {set({ canvasMode: mode })},
//
//
//     edges: [],
//     nodes:[],
//     addNodes: (newNodes) => {
//         set({ nodes: [...get().nodes, ...newNodes] });
//     },
//
//     onNodesChange: (changes) => {
//         set({
//             nodes: applyNodeChanges(changes, get().nodes),
//         });
//     },
//     onEdgesChange: (changes) => {
//         set({
//             edges: applyEdgeChanges(changes, get().edges),
//         });
//     },
//     onConnect: (connection) => {
//         const newEdges = addEdge(connection, get().edges);
//         set({
//             edges: newEdges,
//         });
//     },
//
//
//     setNodes: (nodes) => {
//         set({ nodes });
//     },
//     setEdges: (edges) => {
//         set({ edges });
//     },
//     updateNodeText: (nodeId, text) => {
//         set({
//             nodes: get().nodes.map((node) => {
//                 if (node.id === nodeId) {
//                     return { ...node, data: { ...node.data, text } };
//                 }
//                 return node;
//             }),
//         });
//     },
//     updateNodeDataById: (nodeId, data) => {
//         set({
//             nodes: get().nodes.map((node) => {
//                 if (node.id === nodeId) {
//                     return { ...node, data };
//                 }
//                 return node;
//             }),
//         });
//     },
//
//     removeNodeById: (nodeId) => {
//         set((state) => ({
//             nodes: state.nodes.filter((n) => n.id !== nodeId),
//             edges: state.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
//         }));
//     },
//
//
// }));
