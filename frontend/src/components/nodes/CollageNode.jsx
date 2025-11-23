import '../../style/Nodes.css';
import {Handle, NodeResizer, NodeToolbar, useReactFlow, useUpdateNodeInternals} from "@xyflow/react";
import {ToolButton} from "../utils/Button.jsx";
import {useCallback, useState} from "react";
import {v4 as uuidv4} from "uuid";
import {useStore} from "../../service/useStore.jsx";
import useService from "../../service/useService.jsx";
import CombineIcon from "../../assets/icons/Combine.png";
import html2canvas from "html2canvas";

function CollageNode({ id}) {
    const {
        nodes,
        edges,
        setNodes,setEdges,addNodes,
        setCombineCollagePos,fullText,
        updateNodeDataById,
        baseURL
    } = useStore();
    const { getViewport } = useReactFlow();

    const { combine }=useService()
    const [showTool, setShowTool] = useState(false);
    const nowItem = nodes.find(item => item.id === id);


    const allSelectedObject=Array.from(
        new Set(
            nodes
                .filter(node => node.type === 'card')
                .flatMap(node => node.data?.text?.selectedObject || [])
        )
    )

    const handleButtonClick = useCallback(async() => {

        const viewport = getViewport();
        const zoom = viewport.zoom;

        const rect = document.querySelector(`[data-id='${id}']`)?.getBoundingClientRect();
        const width = rect?.width ?? 400;
        const height = rect?.height ?? 400;

        const viewportPos={
            x:nowItem.position.x * zoom + viewport.x,
            y:nowItem.position.y * zoom + viewport.y,
            x2:nowItem.position.x * zoom + viewport.x - width,
            y2:nowItem.position.y * zoom + viewport.y - height,
        }

        const pane = document.querySelector('.react-flow__renderer');
        const screenshotCanvas = await html2canvas(pane, {
            x: viewportPos.x,
            y: viewportPos.y,
            width: width,
            height: height,
            scale: window.devicePixelRatio,
            allowTaint: true,
            useCORS: true,
        });
        const screenshot = screenshotCanvas.toDataURL('image/png');
        console.log("collage",screenshot);

        const selectedNodes = nodes.filter(n => {


            const nodePos={
                x1:n.position.x,
                y1:n.position.y,
                x2:n.position.x+n.measured.width,
                y2:n.position.y+n.measured.height
            }
            const nowPos={
                x1:nowItem.position.x,
                y1:nowItem.position.y,
                x2:nowItem.position.x+nowItem.measured.width,
                y2:nowItem.position.y+nowItem.measured.height
            }

            return (
                nodePos.x2 > nowPos.x1  &&
                nodePos.x1 < nowPos.x2 &&
                nodePos.y2 > nowPos.y1 &&
                nodePos.y1 < nowPos.y2
            );
        });
        const selectedFigureNodes = selectedNodes.filter(n => n.type === 'card' || n.type === 'image');
        const selectedFigureNames = selectedFigureNodes.length > 0 ? selectedFigureNodes.map(n => n?.data?.imageName) : [];

        if (selectedFigureNames.length <= 0) {
            alert('Generation task failed. Must have images in collage area!');
            return;
        }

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
            const res = await combine({
                screenshot:screenshot ? screenshot : null,
                figure_names:selectedFigureNames ?? [],
                object_list:allSelectedObject ?? [],
                full_text:fullText ?? ""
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
                    source: selectedNodes
                });
            });

        } catch (err) {
            console.error("调用 generate 接口出错:", err);
        }
    }, [nodes]);

    return (
        <div className="collage-node"

             onClick={() => {
                 setShowTool(!showTool)
                 setCombineCollagePos(nowItem.position)
             }}
        >
            <Handle type="target" position="left" style={{background: '#D3D3D3'}}/>

            {showTool && (<NodeToolbar
                    isVisible={true}
                    position={"right"}
                    offset={12}
                    className="card-fig-tool"
                >
                    <div
                        className="card-fig-button">
                        <ToolButton
                            icon={<img src={CombineIcon} style={{width: 20, height: 20}}/>}
                            name={"Combine"}
                            onClick={() => {
                                handleButtonClick()
                            }}
                        />
                    </div>
                </NodeToolbar>
            )}

            <NodeResizer
                minWidth={360}
                minHeight={240}
                isVisible={true}
                handleStyle={{
                    border: '1px solid #d9d9d9',
                    backgroundColor: 'white',
                }}
                onResizeStop={(event, node) => {
                    console.log("节点停止调整尺寸", node.id, node.width, node.height);
                }}
            />

            <Handle type="source" position="right" style={{background: '#D3D3D3'}}/>
        </div>
    );
}

export default CollageNode;
