import '../../style/Nodes.css';
import {useState, useRef, useEffect, useCallback} from 'react';
import { useStore } from "../../service/useStore.jsx";
import expandIcon from "../../assets/icons/Expand.svg";
import unexpandIcon from "../../assets/icons/Unexpand.svg";
import useService from "../../service/useService.jsx";
import {Handle} from "@xyflow/react";
import {v4 as uuidv4} from "uuid";

function TextNode({ id, data }) {
    const { text = "", title = "" ,source=[]} = data;
    const { updateNodeText,
        fullText,
        baseURL,
        edges,
        nodes,
        addNodes,
        setEdges,
        canvasMode,
        updateNodeDataById,
        setNodes
    } = useStore();
    const { changeText } = useService();
    const allSelectedObject=Array.from(
        new Set(
            nodes
                .filter(node => node.type === 'card')
                .flatMap(node => node.data?.text?.selectedObject || [])
        )
    )

    const [isComposing, setIsComposing] = useState(false);
    const [inputValue, setInputValue] = useState(text);
    const [collapsed, setCollapsed] = useState(false);

    const textareaRef = useRef(null);

    useEffect(() => {
        setInputValue(text);
    }, [text]);

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
        }
    }, [inputValue, collapsed]);

    const handleCompositionStart = () => {
        setIsComposing(true);
    };

    const handleCompositionEnd = (e) => {
        setIsComposing(false);
        updateNodeText(id, e.target.value);
    };

    const handleChange = (e) => {
        setInputValue(e.target.value);
        if (!isComposing) {
            updateNodeText(id, e.target.value);
        }
    };

    const handleButtonClick = useCallback(async() => {
        const sourceItem = nodes.find(item => item.id === source);
        const nowItem = nodes.find(item => item.id === id);

        const newNode = {
            id: `card-${uuidv4()}`,
            type: 'card',
            position: { x: nowItem.position.x+400, y: nowItem?.position.y  },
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
            const res = await changeText({
                // figure_name:sourceItem?.data?.imageName ?? "",
                // full_text:fullText ?? ""
                object_list:allSelectedObject ?? [],
                new_text:inputValue ?? "",
            });

            console.log("后端返回结果:", res);

            Object.entries(res).forEach(([key, value], idx) => {
                const imageUrl = value?.image_url ? `${baseURL}${value.image_url}` : "";
                updateNodeDataById(newNode.id, {
                    imageName: key,
                    image: imageUrl,
                    text: {
                        story: value?.story ?? "",
                        keywords: value?.keywords ? value.keywords.split(",").map(k => k.trim()) : [],
                        object: value?.object ? value.object.split(",").map(k => k.trim()) : [],
                        selectedObject: []
                    },
                    loading: false,
                    source: [id],
                });
            });

        } catch (err) {
            console.error("调用 generate 接口出错:", err);
        }
    }, [inputValue,nodes]);

    useEffect(() => {
        if (!nodes || nodes.length === 0) return;

        const currentNode = nodes.find(node => node.id === id);
        if (!currentNode) return;

        const newDraggable =  canvasMode !== 'Highlight'  && canvasMode !== 'Select' ;

        if (currentNode.draggable !== newDraggable) {
            const newNodes = nodes.map((node) =>
                node.id === id ? { ...node, draggable: newDraggable } : node
            );
            setNodes(newNodes);
        }
    }, [canvasMode, id, setNodes, nodes]);


    return (
        <div className="text-node"
             draggable={canvasMode !== "Highlight"}
        >
            <Handle type="target" position="left" style={{background: '#D3D3D3'}}/>

            {title ? <div className="card-section-header"
                          style={{ marginBottom: 8 }}
                          onClick={() => setCollapsed(!collapsed)}>
                <strong>{title.charAt(0).toUpperCase() + title.slice(1)}</strong>
                <img
                    className="chevron"
                    src={collapsed ? expandIcon : unexpandIcon}
                    alt={collapsed ? 'Expand' : 'Collapse'}
                    style={{ width: '16px', height: '16px', marginLeft: '8px' }}
                />
            </div> : null}

            {!collapsed && (
                <div className="text-node-wrapper">
                    <textarea
                        className="text-node-input"
                        id="text"
                        name="text"
                        ref={textareaRef}
                        onCompositionStart={handleCompositionStart}
                        onCompositionEnd={handleCompositionEnd}
                        onChange={handleChange}
                        value={inputValue}
                        placeholder="Please enter your text here..."
                    />
                    <button onClick={handleButtonClick} className="text-node-button">
                        Generate
                    </button>
                </div>
            )}

            <Handle type="source" position="right" style={{background: '#D3D3D3'}}/>
        </div>
    );
}

export default TextNode;
