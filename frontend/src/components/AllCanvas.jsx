import {ReactFlowProvider} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {useStore} from "../service/useStore.jsx";
import { ToolButton } from "./utils/Button.jsx";
import "../style/Canvas.css";
import Canvas from "./overlay/Canvas.jsx";


export default function AllCanvas(leftPanelWidth) {
    const {
        modeList,
        canvasMode,
        setCanvasMode,

    } = useStore();

    return (
        <div className="component-wrapper">
            {/* 左侧工具栏 */}
            <div className="canvas-wrapper">
                <div className="canvas-toolbar-wrapper">
                    <div className="canvas-toolbar">
                        {modeList.map((tool, idx) => (
                            <div key={tool.id}>
                                <ToolButton
                                    icon={<img src={tool.icon} alt={tool.label} style={{width: 20, height: 20}}/>}
                                    name={tool.name}
                                    active={canvasMode === tool.name}
                                    onClick={() => {
                                        setCanvasMode(tool.name);
                                    }}
                                />
                                {(tool.dividerAfter) && <hr/>}
                            </div>
                        ))}
                    </div>
                </div>


                {/* 画布区域 */}
                <div className="canvas-area">
                    <ReactFlowProvider>
                        <Canvas
                            leftPanelWidth={leftPanelWidth}
                            canvasMode={canvasMode}
                        />
                    </ReactFlowProvider>
                </div>
            </div>
        </div>
    );
}
