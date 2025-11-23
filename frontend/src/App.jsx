import {useEffect, useRef, useState} from 'react';
import './App.css';
import Topbar from './components/Topbar';
import StoryEditor from './components/StoryEditor';
import ClusterPanel from './components/ClusterPanel.jsx';
import EditorIcon  from "./assets/icons/editor.png"
import ClusterIcon from "./assets/icons/cluster.png"
import CanvasIcon from "./assets/icons/canvas.png"
import AllCanvas from "./components/AllCanvas.jsx";
import {useStore} from "./service/useStore.jsx";
import {BlackButton, WhiteButton} from "./components/utils/Button.jsx";
import foldIcon from "./assets/icons/fold.svg"

export default function App() {
    const {
        clusterCollapsed,
        setClusterCollapsed,
        clusterSelectShow,
        setClusterSelectShow,
    } = useStore();

    const editorRef = useRef(null);
    const clusterRef = useRef(null);

    const [leftPanelWidth, setLeftPanelWidth] = useState(0);


    useEffect(() => {
        const resizeObserver = new ResizeObserver(() => {
            const editorWidth = editorRef.current?.offsetWidth || 0;
            const clusterWidth = clusterRef.current?.offsetWidth || 0;
            setLeftPanelWidth(editorWidth + clusterWidth);
        });

        if (editorRef.current) resizeObserver.observe(editorRef.current);
        if (clusterRef.current) resizeObserver.observe(clusterRef.current);

        return () => resizeObserver.disconnect();
    }, []);

    return (
        <div className="app">
            <Topbar />
            <div className="main">
                <div ref={editorRef}
                     className="section-container editor-container">
                    <div className="section-header">
                        <img src={EditorIcon} alt="Edit" className="icon-image"/>
                        <span>Editor</span>
                    </div>
                    <StoryEditor />
                </div>


                {/* Cluster Panel */}
                <div ref={clusterRef}
                     className={`section-container cluster-container ${clusterCollapsed ? "collapsed" : ""}`}>
                    <div className="cluster-header">
                        <div className="section-header">
                            <img src={ClusterIcon} alt="Cluster" className="icon-image"/>
                            {clusterCollapsed ? <></> : <span>Cluster</span>}
                        </div>
                        {clusterCollapsed ? <></> : <div className="cluster-header-buttons">
                            {
                                clusterSelectShow?<BlackButton onClick={()=>setClusterSelectShow(!clusterSelectShow)} style={{padding: "4px 16px", height: "32px",marginRight:12}}>Cluster</BlackButton>:
                                    <WhiteButton onClick={()=>setClusterSelectShow(!clusterSelectShow)} style={{padding: "4px 16px", height: "32px",marginRight:12}}>Cluster</WhiteButton>
                            }
                            {/*<WhiteButton onClick={()=>setClusterSelectShow(!clusterSelectShow)} style={{padding: "4px 16px", height: "32px",marginRight:12}}>Cluster</WhiteButton>*/}
                        </div>}
                    </div>
                    <ClusterPanel/>
                </div>

                {/* Canvas */}
                <div className="section-container canvas-container">
                    <div className="section-header">
                        <img src={CanvasIcon} alt="Canvas" className="icon-image"/>
                        <span>Canvas</span>
                    </div>
                    {/*<Canvas />*/}
                    <AllCanvas leftPanelWidth={leftPanelWidth} />
                </div>

            </div>
        </div>
    );
}
