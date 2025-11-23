import {useStore} from "../../service/useStore.jsx";
import { Background, Controls, ReactFlow, useReactFlow} from "@xyflow/react";
import {useCallback, useState} from "react";
import { v4 as uuidv4 } from "uuid";
import {FreeSketch} from "./FreeSketch.jsx";
import CardNode from "../nodes/CardNode.jsx";
import TextNode from "../nodes/TextNode.jsx";
import CollageNode from "../nodes/CollageNode.jsx";
import ImageNode from "../nodes/ImageNode.jsx";
import {FreeWrite} from "./FreeWrite.jsx";
import {FreeWriteNode} from "../nodes/FreeWriteNode.jsx";
import {FreeSketchNode} from "../nodes/FreeSketchNode.jsx";
import SelectionOverlay from "./SelectionOverlay.jsx";
import Modal from "../utils/Modal.jsx";
import useService from "../../service/useService.jsx";
import html2canvas from "html2canvas";
import PlainTextNode from "../nodes/PlainTextNode.jsx";


const nodeTypes = {
    card: CardNode ,
    text: TextNode,
    plainText: PlainTextNode,
    freeWrite: FreeWriteNode,
    freeSketch: FreeSketchNode,
    collage: CollageNode,
    image: ImageNode
};


export  default function Canvas({ leftPanelWidth, canvasMode}) {
    const {
        nodes,
        edges,
        onNodesChange,
        onEdgesChange,
        onConnect,
        setNodes,
        addNodes,
        setEdges,
        removeNodeById,
        setCombineCollagePos,
        fullText,
        baseURL,
        updateNodeDataById,
    } = useStore();
    const { generate } = useService();

    const allSelectedObject=Array.from(
        new Set(
            nodes
                .filter(node => node.type === 'card')
                .flatMap(node => node.data?.text?.selectedObject || [])
        )
    )



    const { screenToFlowPosition } = useReactFlow();
    const { getViewport } = useReactFlow();

    const disableCanvas = canvasMode !== 'Sketch' && canvasMode !== 'Write' && canvasMode !== 'Highlight'&&
        canvasMode !== 'Select'&& canvasMode !== 'Generate' && canvasMode !== 'Lasso'&& canvasMode !== 'Extract'

    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [nodeIdToDelete, setNodeIdToDelete] = useState(null);


    const onDragOver = useCallback((event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
    }, []);

    const onDrop = useCallback((event) => {

        const type = event.dataTransfer.getData('application/reactflow');
        const content = event.dataTransfer.getData('text/plain');
        const imageSrc = event.dataTransfer.getData('imageSrc');
        const sourceId = event.dataTransfer.getData('sourceID');

        if (type === 'text' && content) {
            const position = screenToFlowPosition({
                x: event.clientX,
                y: event.clientY,
            });
            const newNode = {
                id: `text-${uuidv4()}`,
                type: 'text',
                position,
                data: {
                    text: content ,
                    title:"Story",
                    source:[sourceId],
                },
            };

            addNodes([newNode]);

            const newEdges = [{
                id: `${sourceId}-${newNode.id}`,
                source: sourceId,
                target: newNode.id,
                deletable: false,
            }];
            setEdges([...edges, ...newEdges]);

        } else if (type === 'image' && imageSrc) {
            const position = screenToFlowPosition({
                x: event.clientX,
                y: event.clientY,
            });
            const newNode = {
                id: `image-${uuidv4()}`,
                type: 'image',
                position,
                data: {
                    imageName:nodes.find(item => item.id === sourceId)?.data?.imageName,
                    imageSrc ,
                    source:[sourceId]}
            };
            addNodes([newNode]);

            const newEdges = [{
                id: `${sourceId}-${newNode.id}`,
                source: sourceId,
                target: newNode.id,
                deletable: false,
            }];
            setEdges([...edges, ...newEdges]);

        }
    }, [screenToFlowPosition, addNodes,setNodes,nodes]);


    const handleClickAddNode = useCallback((event) => {
        const position = screenToFlowPosition({
            x: event.clientX,
            y: event.clientY,
        });
        if (canvasMode === "Type") {
            const newNode = {
                id: `plainText-${uuidv4()}`,
                type: 'plainText',
                position,
                data: {
                    text: '',
                    source:[]
                },
            };
            addNodes([newNode]);
        }
        if (canvasMode === "Collage") {
            const newNode = {
                id: `collage-${uuidv4()}`,
                type: 'collage',
                position,
                data: {},
                style: { width: 360, height: 240 }
            };
            setNodes([newNode, ...nodes]);
            setCombineCollagePos(position)
        }
    }, [canvasMode, screenToFlowPosition, addNodes, setNodes, nodes]);

    const handleNodeClick = useCallback((event, node) => {
        if (canvasMode === "Delete") {
            setNodeIdToDelete(node.id);
            setShowDeleteModal(true);
        }
    }, [canvasMode,nodes]);



    const handleGenerate = useCallback(async (selection,mode) => {

        const pane = document.querySelector('.react-flow__renderer');

        const inputs = Array.from(
            document.querySelectorAll('.text-node-input, .plain-text-node-input')
        );

        const restores = [];

        inputs.forEach((ta) => {
            if (ta.tagName.toLowerCase() !== 'textarea') return;

            const div = document.createElement('div');

            div.className = `${ta.className} plain-text-snapshot`;

            div.textContent = ta.value;

            const cs = getComputedStyle(ta);
            const copy = (k) => (div.style[k] = cs[k]);
            [
                'font', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing',
                'color', 'backgroundColor', 'textAlign',
                'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
                'borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'borderRadius',
                'boxSizing'
            ].forEach(copy);

            div.style.whiteSpace = 'pre-wrap';
            div.style.overflow = 'visible';
            div.style.display = 'block';
            div.style.width = ta.offsetWidth + 'px';
            div.style.minHeight = ta.scrollHeight + 'px';

            const parent = ta.parentNode;
            parent.replaceChild(div, ta);

            restores.push(() => {
                if (parent && div.parentNode === parent) {
                    parent.replaceChild(ta, div);
                }
            });
        });


        const screenshotCanvas = await html2canvas(pane, {
            x: selection.x,
            y: selection.y,
            width: selection.w,
            height: selection.h,
            scale: window.devicePixelRatio,
            allowTaint: true,
            useCORS: true,
        });

        const screenshot = screenshotCanvas.toDataURL('image/png');
        console.log('generate', screenshot);

        restores.forEach((fn) => fn());


        const viewport = getViewport();
        const zoom = viewport.zoom;

        const viewportPos={
            x1:(selection.x - viewport.x)/zoom,
            y1:(selection.y-viewport.y)/zoom,
            x2:(selection.x - viewport.x + selection.w)/zoom,
            y2:(selection.y - viewport.y + selection.h)/zoom
        }

        const selectedNodes = nodes.filter(n => {
            const nodePos={
                x1:n.position.x,
                y1:n.position.y,
                x2:n.position.x+n.measured.width,
                y2:n.position.y+n.measured.height
            }

            return (
                nodePos.x2 > viewportPos.x1  &&
                nodePos.x1 < viewportPos.x2 &&
                nodePos.y2 > viewportPos.y1 &&
                nodePos.y1 < viewportPos.y2
            );
        });

        const nodesToCreate = [];
        const newEdges = [];
        let initialX = viewportPos.x2 + 24;
        let initialY = viewportPos.y1;
        const count = mode === 'creative' ? 3 : 1;

        for (let i = 0; i < count; i++) {
            const newNode = {
                id: `card-${uuidv4()}`,
                type: 'card',
                position: { x: initialX+ i * 320, y: initialY },
                data: {
                    imageName:"",
                    image: '',
                    text: {
                        story: '',
                        keywords: [],
                        object: [],
                        selectedObject:[]
                    },
                    loading: true,
                    source:selectedNodes
                },
            };
            nodesToCreate.push(newNode);


            selectedNodes.forEach(oldNode => {
                newEdges.push({
                    id: `${oldNode.id}-${newNode.id}`,
                    source: oldNode.id,
                    target: newNode.id,
                    deletable: false,
                });
            });
        }
        addNodes(nodesToCreate);
        setEdges([...edges, ...newEdges]);
        const createdIds = nodesToCreate.map((n) => n.id);
        const selectedFigureNodes = selectedNodes.filter(n => n.type === 'card' || n.type === 'image');
        const selectedFigureNames = selectedFigureNodes.length > 0 ? selectedFigureNodes.map(n => n?.data?.imageName) : [];
        const selectedSketchNodes = selectedNodes.filter(n => n.type === 'freeSketch' );
        const selectedTextNodes = selectedNodes.filter(n => n.type === 'plainText' || n.type === 'text');


        try {
            const res = await generate({
                mode: mode,
                screenshot: screenshot ? screenshot : null,
                figure_name: selectedFigureNames ?? [],
                object_list:allSelectedObject ?? [],
                full_text:fullText ?? "",
                sketch_node:selectedSketchNodes ?? [],
                text_node:selectedTextNodes ?? []
            });

            console.log("后端返回结果:", res);

            Object.entries(res).forEach(([key, value], idx) => {
                updateNodeDataById(createdIds[idx], {
                    imageName: key,
                    image: value?.image_url ? `${baseURL}${value.image_url}` : "",
                    text: {
                        story: value?.story ?? "",
                        keywords: value?.keywords ? value.keywords.split(",").map(k => k.trim()) : [],
                        object: value?.object ? value.object.split(",").map(k => k.trim()) : [],
                        selectedObject: []
                    },
                    loading: false,
                    source: selectedNodes
                });
            });

        } catch (err) {
            console.error("调用 generate 接口出错:", err);
        }

    }, [nodes, setEdges, setNodes, addNodes, screenToFlowPosition]);


    return (
        <>
            <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}

                onPaneClick={handleClickAddNode}
                onNodeClick={handleNodeClick}

                onDrop={onDrop}
                onDragOver={onDragOver}
                fitView

                panOnDrag={disableCanvas}
                zoomOnScroll={disableCanvas}
                selectNodesOnDrag={disableCanvas}
                panOnScroll={disableCanvas}
                proOptions={{hideAttribution: true}}
            >
                {canvasMode === 'Sketch'&& <FreeSketch leftPanelWidth={leftPanelWidth}/>}
                {canvasMode === 'Write'&& <FreeWrite  leftPanelWidth={leftPanelWidth}/>}

                {canvasMode === 'Generate' && <SelectionOverlay canvasMode={canvasMode} handleGenerate={handleGenerate} />}

                <Controls position="top-right"
                          orientation="horizontal"
                          showInteractive={false}
                          style={{
                              backgroundColor: 'white',
                              borderRadius: '8px',
                              padding: '4px',
                          }}
                />
                <Background variant="dots" gap={12} size={1}/>
                {/*<ViewportChangeLogger onViewportChange={setViewport}/>*/}



            </ReactFlow>

            {showDeleteModal && (
                <Modal
                    title="Delete Node?"
                    content="Are you sure you want to delete this node? This cannot be undone."
                    confirmText="Delete"
                    cancelText="Cancel"
                    onConfirm={() => {
                        if (nodeIdToDelete) {
                            removeNodeById(nodeIdToDelete);
                        }
                        setShowDeleteModal(false);
                        setNodeIdToDelete(null);
                    }}
                    onCancel={() => {
                        setShowDeleteModal(false);
                        setNodeIdToDelete(null);
                    }}
                />
            )}
        </>
    );
}
