import {Handle, NodeToolbar} from '@xyflow/react';
import {useCallback, useEffect, useState} from 'react';
import '../../style/Nodes.css';
import expandIcon from "../../assets/icons/Expand.svg";
import unexpandIcon from "../../assets/icons/Unexpand.svg";
import {useStore} from "../../service/useStore.jsx";
import {ToolButton} from "../utils/Button.jsx";
import LassoIcon from "../../assets/icons/Lasso.svg";
import FilterIcon from "../../assets/icons/filter.svg";
import PerpIcon from "../../assets/icons/persp_change.svg";
import filter0 from "../../assets/filterImg/0.png"
import filter1 from "../../assets/filterImg/1.png"
import filter2 from "../../assets/filterImg/2.png"
import filter3 from "../../assets/filterImg/3.png"
import filter4 from "../../assets/filterImg/4.png"
import LassoImage from "../utils/LassoImage.jsx";
import HighlightText from "../utils/HighlightText.jsx";
import { BallCircus } from "react-pretty-loading";
import useService from "../../service/useService.jsx";
import {v4 as uuidv4} from "uuid";
import EditIcon from "../../assets/icons/Edit.png";
import AddIcon from "../../assets/icons/Add.png";

const filters = [
    filter0,
    filter1,
    filter2,
    filter3,
    filter4,
];

// 映射滤镜图片索引到后端滤镜类型名称
const filterTypeMap = {
    [filter0]: "warm",
    [filter1]: "calm",
    [filter2]: "dramatic",
    [filter3]: "dreamy",
    [filter4]: "monochrome"
};

export default function CardNode({ data ,id}) {
    const { image, text = {},loading,source } = data;
    const {
        canvasMode,
        setCanvasMode,
        nodes,
        edges,
        setNodes,setEdges,addNodes,
        selectedContext=[],
        setSelectedContext,
        updateNodeText,
        fullText,
        updateNodeDataById,
        baseURL,
    } = useStore();
    const allSelectedObject=Array.from(
        new Set(
            nodes
                .filter(node => node.type === 'card')
                .flatMap(node => node.data?.text?.selectedObject || [])
        )
    )

    const {filter,changePerspective,cluster} =useService();
    const nowItem = nodes.find(item => item.id === id);

    const [editingIndex, setEditingIndex] = useState(null);

    const [perspList, setPerspList] = useState(['1',...(nowItem?.data?.text?.selectedObject ?? []),'3']);
    const [showTool, setShowTool] = useState(false);
    const [figMode, setFigMode] = useState("")

    const [isImageChecked, setIsImageChecked] = useState(false);
    const [selectedPersp, setSelectedPersp] = useState("");
    const [selectedFilter, setSelectedFilter] = useState("");

    const [collapsed, setCollapsed] = useState({});
    const [isAnyStoryEditing, setIsAnyStoryEditing] = useState(false);
    const toggle = (key) =>
        setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
    const textKeys = Object.keys(text).filter((k) => k !== 'keywords' && k !=='object' && k !=='selectedObject');

    const handleStoryEditingChange = useCallback((isEditing) => {
        setIsAnyStoryEditing(isEditing);
    }, []);


    useEffect(()=>{
        setPerspList(['1',...(nowItem?.data?.text?.selectedObject ?? []),'3'])

        const updatedContext = selectedContext.map(contextItem => {
            const latestNode = nodes.find(node => node.id === contextItem.sourceId);
            if (latestNode) {
                const latestText = latestNode.data?.text || {};
                const textKeys = Object.keys(latestText).filter((k) => k !== 'keywords' && k !== 'object' && k !== 'selectedObject');
                
                const updatedText = {
                    selectedObject: latestText.selectedObject || [],
                    object: latestText.object || [],
                };
                
                // 为每个 textKey 创建高亮数组
                textKeys.forEach(key => {
                    updatedText[key] = contextItem.data?.text?.[key] || [];
                });
                
                return {
                    ...contextItem,
                    data: {
                        ...contextItem.data,
                        text: updatedText
                    }
                };
            }
            return contextItem;
        });
        if (updatedContext !== selectedContext) {
            setSelectedContext(updatedContext);
        }
    },[nodes])

    useEffect(() => {
        if(selectedContext?.some(item => item?.sourceId === id)){
            setIsImageChecked(true);
        }
        if(isImageChecked && !selectedContext?.some(item => item?.sourceId === id)){
            const textKeys = Object.keys(text).filter((k) => k !== 'keywords' && k !== 'object' && k !== 'selectedObject');
            
            const newText = {
                selectedObject: nowItem?.data?.text?.selectedObject || [],
                object: nowItem?.data?.text?.object || [],
            };
            
            // 为每个 textKey 创建空的高亮数组
            textKeys.forEach(key => {
                newText[key] = [];
            });
            
            const newEntry = {
                id: `selected-${id}-${uuidv4()}`,
                sourceId: id,
                data: {
                    image: nowItem?.data?.image,
                    imageName: nowItem?.data?.imageName,
                    text: newText
                },
            };
            setSelectedContext([...selectedContext, newEntry]);
        }
    }, [isImageChecked,selectedContext,id]);

    const handleImageNotChecked = useCallback(() => {
        if(selectedContext?.some(item => item?.sourceId === id)){
            const filtered = selectedContext.filter(ctx => { return ctx?.sourceId !== id });
            setSelectedContext(filtered);
        }
    }, [selectedContext, setSelectedContext, id, nowItem]);


    const isHighlightMode = canvasMode==="Highlight"

    const handleLassoDragStart = useCallback((croppedImageSrc) => {
        const tempDiv = document.createElement('div');
        tempDiv.innerText = 'Drag cropped image';
        tempDiv.style.position = 'absolute';
        tempDiv.style.top = '-1000px';
        document.body.appendChild(tempDiv);

        const dragEvent = new DragEvent('dragstart', {
            bubbles: true,
            composed: true,
            clientX: 0,
            clientY: 0
        });
        dragEvent.dataTransfer.setData('application/reactflow', 'image');
        dragEvent.dataTransfer.setData('image/png', croppedImageSrc);
        dragEvent.dataTransfer.setDragImage(tempDiv, 0, 0);
        tempDiv.remove();

        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        dragEvent.dataTransfer.setDragImage(canvas, 0, 0);

        window.dispatchEvent(dragEvent);
    }, []);


    const handleDragTextStart = useCallback((e, text) => {
        if (e.type === 'dragstart') {
            e.dataTransfer.setData('application/reactflow', 'text');
            e.dataTransfer.setData('text/plain', text);
            e.dataTransfer.setData('sourceId', id);
            e.dataTransfer.effectAllowed = 'move';
        }

        if (e.type === 'touchstart') {
            const touch = e.touches[0];
            const tempDiv = document.createElement('div');
            tempDiv.innerText = 'Drag text';
            tempDiv.style.position = 'absolute';
            tempDiv.style.top = '-1000px';
            document.body.appendChild(tempDiv);

            const dragEvent = new DragEvent('dragstart', {
                bubbles: true,
                composed: true,
                clientX: touch.clientX,
                clientY: touch.clientY,
            });

            dragEvent.dataTransfer.setData('application/reactflow', 'text');
            dragEvent.dataTransfer.setData('text/plain', text);
            dragEvent.dataTransfer.setData('sourceId', id);
            dragEvent.dataTransfer.effectAllowed = 'move';

            document.body.removeChild(tempDiv);
            window.dispatchEvent(dragEvent);
        }
    }, []);


    const handleDragImgStart = useCallback((e, imageSrc) => {
        if (e.type === 'dragstart') {
            e.dataTransfer.setData('application/reactflow', 'image');
            e.dataTransfer.setData('imageSrc', imageSrc);
            e.dataTransfer.setData('sourceId', id);
            e.dataTransfer.effectAllowed = 'move';
        }

        if (e.type === 'touchstart') {
            const touch = e.touches[0];
            const tempDiv = document.createElement('div');
            tempDiv.innerText = 'Drag image';
            tempDiv.style.position = 'absolute';
            tempDiv.style.top = '-1000px';
            document.body.appendChild(tempDiv);

            const dragEvent = new DragEvent('dragstart', {
                bubbles: true,
                composed: true,
                clientX: touch.clientX,
                clientY: touch.clientY,
            });
            dragEvent.dataTransfer.setData('application/reactflow', 'image');
            dragEvent.dataTransfer.setData('imageSrc', imageSrc);
            dragEvent.dataTransfer.setData('sourceId', id);

            document.body.removeChild(tempDiv);
            window.dispatchEvent(dragEvent);
        }
    }, []);


    const handleFilterGeneration = useCallback(async (filterItem) => {
        const newNode = {
            id: `card-${uuidv4()}`,
            type: 'card',
            position: { x: nowItem.position.x + 400, y: nowItem?.position.y },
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
                source:[id]
            },
        };
        addNodes([newNode]);
        const newEdges = [{
            id: `${id}-${newNode.id}`,
            source: id,
            target: newNode.id,
            deletable: false,
        }];
        setEdges([...edges, ...newEdges]);

        try {
            const res = await filter({
                figure_name: nowItem?.data?.imageName ?? "",
                type: filterTypeMap[filterItem] ?? "warm",
                object_list:allSelectedObject ?? [],
                full_text:fullText ?? ""
            });
            console.log("filter 接口返回:", res);

            Object.entries(res).forEach(([key, value], idx) => {
                updateNodeDataById(newNode.id, {
                    imageName: key,
                    image: value?.image_url ? `${baseURL}${value.image_url}` : "",
                    text: {
                        story: value?.story ?? "",
                        keywords: value?.keywords ? value.keywords.split(",").map(k => k.trim()) : [],
                        object: value?.object ? value.object.split(",").map(k => k.trim()) : [],
                        selectedObject: []
                    },
                    loading: false,
                    source: [id]
                });
            });

        } catch (err) {
            console.error("调用 changePerspective 接口出错:", err);
        }

    }, [nodes, edges, id, filter, addNodes, setEdges, setNodes]);

    const handlePerspChange = useCallback(async (perspItem) => {
        const newNode = {
            id: `card-${uuidv4()}`,
            type: 'card',
            position: { x: nowItem.position.x + 400, y: nowItem?.position.y },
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
                source:[id]
            },
        };
        addNodes([newNode]);

        const newEdges = [{
            id: `${id}-${newNode.id}`,
            source: id,
            target: newNode.id,
            deletable: false,
        }];
        setEdges([...edges, ...newEdges]);

        const allHighlights = {
            text_pairs: allSelectedObject.reduce((acc, objName) => {
                if (!objName) return acc;

                // 找到每个 objectName 对应的 selectedContext 条目
                const columnData = selectedContext.filter(context =>
                    context.data.text.object && context.data.text.object.includes(objName)
                );

                const highlights = columnData.flatMap(item =>
                    (item?.data?.text?.story ?? []).map(storyItem => ({
                        text: storyItem.highlight ?? "",
                        comments: storyItem.annotation ?? ""
                    }))
                );

                acc[objName] = highlights;
                return acc;
            }, {})
        };
        console.log(allHighlights,111)

        try {
            const res = await cluster(allHighlights);

        } catch (err) {
            console.error("调用 cluster 接口出错:", err);
        }

        try {
            const res = await changePerspective({
                figure_name: nowItem?.data?.imageName ?? "",
                type: perspItem ?? "1",
                object_list:allSelectedObject ?? [],
                full_text:fullText ?? ""
            });
            console.log("changePerspective 接口返回:", res);

            Object.entries(res).forEach(([key, value], idx) => {
                updateNodeDataById(newNode.id, {
                    imageName: key,
                    image: value?.image_url ? `${baseURL}${value.image_url}` : "",
                    text: {
                        story: value?.story ?? "",
                        keywords: value?.keywords ? value.keywords.split(",").map(k => k.trim()) : [],
                        object: value?.object ? value.object.split(",").map(k => k.trim()) : [],
                        selectedObject: []
                    },
                    loading: false,
                    source: [id]
                });
            });

        } catch (err) {
            console.error("调用 changePerspective 接口出错:", err);
        }
    }, [nodes, edges, id, changePerspective, addNodes, setEdges, setNodes]);


    useEffect(() => {
        if (!nodes || nodes.length === 0) return;

        const currentNode = nodes.find(node => node.id === id);
        if (!currentNode) return;

        const newDraggable = figMode !== 'Lasso' &&figMode !== 'Extract' && canvasMode !== 'Highlight'  && canvasMode !== 'Select' ;

        if (currentNode.draggable !== newDraggable) {
            const newNodes = nodes.map((node) =>
                node.id === id ? { ...node, draggable: newDraggable } : node
            );
            setNodes(newNodes);
        }
    }, [canvasMode, id, setNodes, nodes,figMode]);

    if (loading) {
        return (
            <div className="card-node">
                <Handle type="target" position="left" style={{background: '#D3D3D3'}}/>

                <div className="card-section">
                    <div className="card-section-header">
                        <strong>Object</strong>
                    </div>
                    <div className="card-keywords">
                        <div className='object'>
                            <div className="loading-text">Generating...</div>
                        </div>
                    </div>
                </div>
                <div className="card-section">
                    <div className="card-section-header">
                        <strong>Keyword</strong>
                    </div>
                    <div className="card-keywords">
                        <div className='object'>
                            <div className="loading-text">Generating...</div>
                        </div>
                    </div>
                </div>
                <div className="card-image-block">
                    <div style={{
                        background: "rgba(155,144,194,0.24)",
                        width: 360,
                        height: 360,
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        borderRadius:8,
                        fontSize: 12
                    }}>
                        <BallCircus loading={loading} center />
                    </div>
                </div>
                <div className="card-section">
                    <div className="card-section-header">
                        <strong>Story</strong>
                    </div>
                    <div className="card-keywords">
                        <div
                            className='object'>
                            <div className="loading-text">Generating...</div>
                        </div>
                    </div>
                </div>
                <Handle type="source" position="right" style={{background: '#D3D3D3'}}/>
            </div>
        );
    }

    const nodeHighlights = selectedContext.find(entry => entry.sourceId === id);


    return (
        <div className={`card-node ${isAnyStoryEditing ? 'editing' : ''}`}>
            <Handle type="target" position="left" style={{background: '#D3D3D3'}}/>
            {showTool && (
                <NodeToolbar
                    isVisible={data.toolbarVisible}
                    position={"right"}
                    offset={12}
                    className="card-fig-tool"
                >
                    <div
                        className="card-fig-button">

                        <ToolButton
                            icon={<img src={LassoIcon} style={{width: 20, height: 20}}/>}
                            name={"Extract"}
                            active={figMode === "Extract" && canvasMode === "Extract"}
                            onClick={() => {
                                setCanvasMode(figMode !== "Extract" ? "Extract" : "Drag")
                                setFigMode(figMode !== "Extract" ? "Extract" : "")
                            }}
                        />

                        <ToolButton
                            icon={<img src={FilterIcon} style={{width: 20, height: 20}}/>}
                            name={"Filter"}
                            active={figMode === "Filter"}
                            onClick={() => {
                                setCanvasMode(canvasMode === "Extract" ? "Drag" : canvasMode)
                                setFigMode(figMode !== "Filter" ? "Filter" : "")
                            }}
                        />

                        <ToolButton
                            icon={<img src={PerpIcon} style={{width: 20, height: 20}}/>}
                            name={"Perspective Change"}
                            active={figMode === "Perp"}
                            onClick={() => {
                                setCanvasMode(canvasMode === "Extract" ? "Drag" : canvasMode)
                                setFigMode(figMode !== "Perp" ? "Perp" : "")
                            }}
                        />
                    </div>

                    {figMode === "Filter" && (
                        <div className="change-filter-bar">
                            {filters.map((filter, index) => (
                                <div className="tool-button-wrapper">
                                    {/*<button*/}
                                    {/*    className={`tool-button ${active ? "active" : ""}`}*/}
                                    {/*    onClick={onClick}*/}
                                    {/*    style={style}*/}
                                    {/*>*/}
                                    {/*    <img src={img} alt=""/>*/}
                                    {/*</button>*/}
                                    <div
                                        key={index}
                                        className={`filter-item`}
                                        onClick={() => {
                                            setSelectedFilter(filter);
                                            handleFilterGeneration(filter);
                                        }}
                                    >
                                        <img
                                            className={`filter-item-img ${filter === selectedFilter ? 'selected' : ''}`}
                                            src={filter} style={{width: 32, height: 32}}/>
                                    </div>
                                    <div className="custom-tooltip">
                                        {filterTypeMap[filter]}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {figMode === "Perp" && (
                        <div className="change-persp-bar">
                            {perspList.map((persp, index) => (
                                <div
                                    key={index}
                                    className={`persp-item ${persp === selectedPersp ? 'selected' : ''}`}
                                    onClick={() => {
                                        setSelectedPersp(persp);
                                        handlePerspChange(persp);
                                    }}
                                >
                                    {persp}
                                </div>
                            ))}
                        </div>
                    )}

                </NodeToolbar>)
            }

            {/* object */}
            {Array.isArray(text.object) && (
                <div className="card-section">
                    <div className="card-section-header">
                        <strong>Object</strong>
                        <img
                            className="chevron"
                            src={AddIcon}
                            style={{width: '16px', height: '16px', paddingRight: '7px',cursor: 'pointer'}}
                            onClick={() => {
                                const newIndex = nowItem?.data?.text?.object?.length;
                                const newObjects = [...nowItem?.data?.text?.object, ''];
                                updateNodeText(id, {
                                    ...text,
                                    object: newObjects
                                });
                                setEditingIndex(newIndex);
                            }}
                        />
                    </div>

                    {!collapsed['object'] && (
                        <div className="card-object">
                            {nowItem?.data?.text?.object?.map((kw, i) => {
                                const isSelected = nowItem?.data?.text?.selectedObject.includes(kw);
                                const isEditing = editingIndex === i;

                                return (
                                    <div
                                        key={i}
                                        className={`object ${isSelected ? 'selected' : ''}`}
                                        onClick={() => {
                                            if(kw !== "") {
                                                if (isHighlightMode) {
                                                    if (isSelected) {
                                                        updateNodeText(id, {
                                                            ...text,
                                                            selectedObject: nowItem?.data?.text?.selectedObject?.filter(k => k !== kw)
                                                        });

                                                    } else {
                                                        updateNodeText(id, {
                                                            ...text,
                                                            selectedObject: [...nowItem?.data?.text?.selectedObject, kw]
                                                        });
                                                    }
                                                }
                                            }
                                        }}
                                    >
                                        {isEditing ? (
                                            <input
                                                value={kw}
                                                onChange={(e) => {
                                                    const updated = [...nowItem?.data?.text?.object];
                                                    updated[i] = e.target.value;
                                                    const cleaned = updated.filter(o => o.trim() !== '');
                                                    updateNodeText(id, {
                                                        ...text,
                                                        object: cleaned,
                                                        selectedObject: (text.selectedObject || []).filter(o => cleaned.includes(o))
                                                    });
                                                }}
                                                onBlur={() => {
                                                    const cleaned = nowItem?.data?.text?.object.filter(o => o.trim() !== '');
                                                    updateNodeText(id, {
                                                        ...text,
                                                        object: cleaned,
                                                        selectedObject: (text.selectedObject || []).filter(o => cleaned.includes(o))
                                                    });
                                                    setEditingIndex(null);
                                                }}
                                                autoFocus
                                            />
                                        ) : (
                                            <>
                                                {kw}
                                                <img
                                                    src={EditIcon}
                                                    onClick={() => setEditingIndex(i)}
                                                    style={{
                                                        width: '16px',
                                                        height: '16px',
                                                        marginLeft: '8px',
                                                        cursor: 'pointer'
                                                    }}
                                                />
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}


            {/* img */}
            {image && (
                <div className="card-image-block"
                     draggable={canvasMode === "Select"}
                     onDragStart={(e)=>handleDragImgStart(e,image)}
                     onTouchStart={(e) => {
                         e.preventDefault();
                         handleDragImgStart(e, text[key]);
                     }}
                     onTouchMove={(e) => e.preventDefault()}

                >
                    {isHighlightMode && (
                        <input
                            type="checkbox"
                            className="image-checkbox"
                            checked={isImageChecked}
                            onChange={() => {
                                handleImageNotChecked();
                                setIsImageChecked(!isImageChecked)
                            }}
                        />
                    )}
                    {
                        canvasMode === "Collage" || canvasMode === "Extract" ?
                            <LassoImage
                                sourcePos={id}
                                imageUrl={image}
                                isLassoMode={canvasMode === "Collage"}
                                isExtractMode={canvasMode === "Extract"}
                                sourceId={id}
                                onLassoDragStart={handleLassoDragStart}
                                onClick={() => setShowTool(!showTool)}
                            /> : <img onClick={() => setShowTool(!showTool)}
                                      src={image} alt="preview"
                                      style={{cursor: 'pointer'}}
                            />
                    }
                </div>
            )}

            {/* keywords */}
            {Array.isArray(text.keywords) && (
                <div className="card-section">
                    <div className="card-section-header" onClick={() => toggle('keywords')}>
                        <strong>Keyword</strong>
                        <img
                            className="chevron"
                            src={collapsed['keywords'] ? expandIcon : unexpandIcon}
                            alt={collapsed['keywords'] ? 'Expand' : 'Collapse'}
                            style={{width: '16px', height: '16px', marginLeft: '8px'}}
                        />
                    </div>
                    {!collapsed['keywords'] && (
                        <div className="card-keywords">
                            {text.keywords.map((kw, i) => {
                                return (
                                    <div
                                        key={i}
                                        className={`keyword`}
                                    >
                                        {kw}
                                    </div>
                                );
                            })}
                        </div>
                    )}

                </div>
            )}


            {/* story */}
            {textKeys.map((key) => (
                <div className="card-section" key={key}
                     draggable={canvasMode === "Select"}
                     onDragStart={(event) => handleDragTextStart(event, text[key])}
                     onTouchStart={(e) => {
                         e.preventDefault();
                         handleDragTextStart(e, text[key]);
                     }}
                     onTouchMove={(e) => e.preventDefault()}
                >
                    <div className="card-section-header" onClick={() => toggle(key)}>
                        <strong>{key.charAt(0).toUpperCase() + key.slice(1)}</strong>
                        <img
                            className="chevron"
                            src={collapsed[key] ? expandIcon : unexpandIcon}
                            alt={collapsed[key] ? 'Expand' : 'Collapse'}
                            style={{width: '16px', height: '16px', marginLeft: '8px'}}
                        />
                    </div>
                    {!collapsed[key] && (
                        <HighlightText
                            text={text[key]}
                            highlights={(() => {
                                const highlights = nodeHighlights?.data?.text?.[key];
                                if (!highlights) return [];
                                if (!Array.isArray(highlights)) {
                                    console.warn('highlights is not an array for key:', key, highlights);
                                    return [];
                                }
                                return highlights;
                            })()}
                            isHighlightMode={isHighlightMode}
                            textKey={key}
                            sourceId={id}
                            onEditingChange={handleStoryEditingChange}
                        />
                    )}
                </div>
            ))}

            <Handle type="source" position="right" style={{background: '#D3D3D3'}}/>
        </div>
    );
}
