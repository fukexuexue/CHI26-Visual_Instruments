import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {useStore} from "../service/useStore.jsx";
import "../style/ClusterPanel.css"
import foldIcon from "../assets/icons/fold.svg"
import unfoldIcon from "../assets/icons/unfold.svg"
import {BlackButton, WhiteButton} from "./utils/Button.jsx";
import {BallCircus} from "react-pretty-loading";
import useService from "../service/useService.jsx";


export default function ClusterPanel() {
    const {
        selectedContext,
        nodes,
        clusterCollapsed,
        setClusterCollapsed,
        clusterSelectShow,
    } = useStore();
    const {cluster}=useService()

    const [selectionType, setSelectionType] = useState(null);
    const [selectedColumn, setSelectedColumn] = useState(null);
    const [selectedImageData, setSelectedImageData] = useState(null);

    const [selectedTab, setSelectedTab] = useState('Plot');

    const [selectedObjects,setSelectedObjects] = useState([]);
    const [filteredData,setFilteredData] = useState([]);

    const [columnConclusion, setColumnConclusion] = useState({
        Plot:"",
        Setting:"" ,
        Description:"",
        loading:true
    });

    const allSelectedObject=Array.from(
        new Set(
            nodes
                .filter(node => node.type === 'card')
                .flatMap(node => node.data?.text?.selectedObject || [])
        )
    )
    useEffect(() => {
        setSelectedObjects(Array.from(
            new Set(
                nodes
                    .filter(node => node.type === 'card')
                    .flatMap(node => node.data?.text?.selectedObject || [])
            )
        ))
        setFilteredData(selectedObjects.map(objName => {
                const columnData = selectedContext.filter(context =>
                    context.data.text.object && context.data.text.object.includes(objName)
                );
                return {
                    objectName: objName,
                    items: columnData,
                };
            })
        )
    },[nodes])

    useEffect(() => {
        setFilteredData(selectedObjects.map(objName => {
                const columnData = selectedContext.filter(context =>
                    context.data.text.object && context.data.text.object.includes(objName)
                );
                return {
                    objectName: objName,
                    items: columnData,
                };
            })
        )
    },[nodes,selectedContext,selectedObjects,selectedImageData,selectedColumn,selectionType])

    const lastCacheRef = useRef({});

    const handleColumnClick = useCallback(async (objectName) => {
        if (selectedColumn === objectName) {
            setSelectedColumn("");
            setSelectionType(null);
            return;
        }

        setSelectedColumn(objectName);
        setSelectionType("column");
        setSelectedImageData(null);
        setColumnConclusion({
            Plot: "",
            Setting: "",
            Description: "",
            loading: true,
        });

        // 生成 highlights
        const allHighlights = {
            text_pairs: filteredData.reduce((acc, d) => {
                if (!d?.objectName) return acc;

                const highlights = d.items?.flatMap(item =>
                    (item?.data?.text?.story ?? []).map(storyItem => ({
                        text: storyItem.highlight ?? "",
                        comments: storyItem.annotation ?? ""
                    }))
                ) ?? [];

                acc[d.objectName] = highlights;
                return acc;
            }, {}),
        };

        // 当前 objectName 对应的数据
        const currentHighlights = JSON.stringify(allHighlights.text_pairs[objectName] ?? []);

        // ✅ 如果缓存里有并且没变化 → 用缓存
        if (
            lastCacheRef.current[objectName] &&
            lastCacheRef.current[objectName].highlights === currentHighlights
        ) {
            console.log("跳过请求，使用缓存数据:", objectName);
            setColumnConclusion({
                ...lastCacheRef.current[objectName].conclusion,
                loading: false,
            });
            return;
        }

        try {
            const res = await cluster(allHighlights);
            console.log("后端返回结果:", res);

            Object.entries(res).forEach(([key, value]) => {
                const conclusion = {
                    Plot: value?.plot ?? "",
                    Setting: value?.setting ?? "",
                    Description: value?.description ?? "",
                    loading: false,
                };

                if (key === objectName) {
                    setColumnConclusion(conclusion);
                }

                // ✅ 更新缓存（所有 key 都存起来）
                lastCacheRef.current[key] = {
                    highlights: JSON.stringify(allHighlights.text_pairs[key] ?? []),
                    conclusion,
                };
            });
        } catch (err) {
            console.error("调用 generate 接口出错:", err);
        }
    }, [filteredData, selectedColumn]);


    // const handleColumnClick = useCallback(async (objectName) => {
    //     if (selectedColumn === objectName) {
    //         setSelectedColumn("");
    //         setSelectionType(null);
    //     } else {
    //         setSelectedColumn(objectName);
    //         setSelectionType('column');
    //         setSelectedImageData(null);
    //         setColumnConclusion({
    //             Plot: "",
    //             Setting:"",
    //             Description:"",
    //             loading:true
    //         });
    //
    //         const allHighlights = {
    //             text_pairs: filteredData.reduce((acc, d) => {
    //                 if (!d?.objectName) return acc;
    //
    //                 const highlights = d.items?.flatMap(item =>
    //                     (item?.data?.text?.story ?? []).map(storyItem => ({
    //                         text: storyItem.highlight ?? "",
    //                         comments: storyItem.annotation ?? ""
    //                     }))
    //                 ) ?? [];
    //
    //                 acc[d.objectName] = highlights;
    //                 return acc;
    //             }, {})
    //         };
    //
    //         try {
    //             const res = await cluster(allHighlights);
    //             console.log("后端返回结果:", res);
    //
    //
    //             Object.entries(res).forEach(([key, value], idx) => {
    //                 if(key===objectName){
    //                     setColumnConclusion({
    //                         Plot: value?.plot ?? "",
    //                         Setting:value?.setting ?? "",
    //                         Description:value?.description ?? "",
    //                         loading:false
    //                     });
    //                 }
    //             });
    //
    //         } catch (err) {
    //             console.error("调用 generate 接口出错:", err);
    //         }
    //
    //     }
    // },[nodes,selectedContext,selectedColumn])


    const handleImageClick = (imageData) => {
        setSelectionType('image');
        setSelectedImageData(imageData);
        setSelectedColumn("");
    };


    const imageItems = useMemo(() => {
        if (!selectedImageData?.data) return [];
        const data = selectedContext?.filter(context => context?.id === selectedImageData?.id)[0]?.data;

        return Object.values(data?.text)
            .flatMap(arr => Array.isArray(arr) ? arr : [])
            .filter(x => x?.highlight || x?.annotation)
            .map(x => ({
                highlight: x?.highlight || '',
                annotation: x?.annotation || ''
            }));
    }, [selectedImageData, selectedContext]);


    return (
        <>
            <div className="component-wrapper-ClusterPanel">
                <div className="top-panel" style={{
                    justifyContent: clusterCollapsed ? 'center' : 'flex-start'
                }}>
                    {clusterCollapsed ?
                        <img src={unfoldIcon} className="cluster-icon-image"
                             onClick={() => setClusterCollapsed(!clusterCollapsed)}/> :

                        <div className="top-panel-content">
                            <div className="top-panel-title">
                                <div style={{width: 24}}></div>
                                {
                                    clusterSelectShow ? "Choose Cluster Content" : "Cluster Result"
                                }
                                <img src={foldIcon} className="top-panel-icon-image"
                                     onClick={() => setClusterCollapsed(!clusterCollapsed)}/>
                            </div>

                            <div className="scrollable-list-wrapper">
                                {clusterSelectShow || selectedObjects?.length === 0 ?
                                    <div className="cluster-select">
                                        <div className="change-ob-bar">
                                            {allSelectedObject.map((ob, index) => (
                                                <div
                                                    key={index}
                                                    className={`ob-item ${selectedObjects.includes(ob) ? 'selected' : ''}`}
                                                    onClick={() => {
                                                        if (selectedObjects.includes(ob)) {
                                                            setSelectedObjects(selectedObjects.filter(item => item !== ob));
                                                        } else {
                                                            setSelectedObjects([...selectedObjects, ob]);
                                                        }
                                                    }}
                                                >
                                                    {ob}
                                                </div>
                                            ))}
                                        </div>
                                    </div> :
                                    <div className="cluster-result-panel-container">
                                        <div className="header-row">
                                            {filteredData.map((col, colIndex) => (
                                                <div key={colIndex} className="header-cell">
                                                    <WhiteButton
                                                        style={{
                                                            height: 24, width: 140, marginRight: 12, marginBottom:2,marginTop:2,
                                                            fontSize: 12,
                                                            backgroundColor: selectedColumn !== col.objectName ? "white" : "black",
                                                            color: selectedColumn !== col.objectName ? "black" : "white"
                                                        }}
                                                        onClick={() =>  handleColumnClick(col.objectName)}
                                                    >
                                                        {col.objectName}
                                                    </WhiteButton>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="content-grid">
                                            {filteredData.map((col, colIndex) => (
                                                <div key={colIndex} className="column" style={{position: 'relative'}}>
                                                    {selectedColumn === col.objectName && (
                                                        <div className="column-highlight"></div>
                                                    )}
                                                    <div className="column-divider"></div>
                                                    {col.items.map((item, itemIndex) => (
                                                        <div
                                                            key={item.id}
                                                            className={`image-container`}
                                                            onClick={() => handleImageClick(item)}
                                                        >
                                                            <img
                                                                className={`cluster-image ${selectionType === 'image' && selectedImageData?.id === item.id ? 'selected' : ''}`}
                                                                src={item.data.image}
                                                                 alt={`Content for ${col.objectName}`}/>
                                                        </div>
                                                    ))}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                }
                            </div>
                        </div>
                    }
                </div>


                <div className="bottom-panel">
                    {clusterCollapsed ? (
                        <div style={{display: "flex", justifyContent: "center",alignItems:"center"}}>
                            <img src={unfoldIcon} className="cluster-icon-image"
                                 onClick={() => setClusterCollapsed(!clusterCollapsed)}/>
                        </div>
                    ) : (
                        <div className="bottom-panel-wrapper">
                        <div className="title-tab-bar">
                                {
                                    selectionType === 'image' && (
                                        <div>
                                            Story Highlights
                                        </div>
                                    )
                                }
                                {
                                    selectionType === 'column' && (
                                        <div style={{paddingBottom:4}}>
                                            Content
                                        </div>
                                    )
                                }
                                {
                                    selectionType === 'column' && (
                                        <div className="column-tab">
                                            <div
                                                className={`column-tab-item ${selectedTab ==="Plot" ? "selected" : ""}`}
                                                onClick={() => setSelectedTab("Plot")}
                                            >
                                                Plot
                                            </div>
                                            <div
                                                className={`column-tab-item ${selectedTab ==="Setting" ? "selected" : ""}`}
                                                onClick={() => setSelectedTab("Setting")}
                                            >
                                                Setting
                                            </div>
                                            <div
                                                className={`column-tab-item ${selectedTab ==="Description" ? "selected" : ""}`}
                                                onClick={() => setSelectedTab("Description")}
                                            >
                                                Description
                                            </div>
                                        </div>
                                    )
                                }
                            </div>
                            {selectionType === 'column' && (
                                <div className="cluster-highlight-text">
                                    {!columnConclusion?.loading ?
                                    <div className="cluster-column-show">
                                        { columnConclusion[selectedTab] }
                                    </div>
                                        :
                                        <div style={{background:"rgba(155, 144, 194, 0.24)",height:"100%"}}>
                                            <BallCircus loading={true} center style={{color:"black"}} />
                                        </div>
                                    }
                                </div>
                            )}
                            {selectionType === 'image' && (
                                <div className="cluster-highlight-text">
                                    {(() => {
                                        return imageItems?.length ?
                                            <div>
                                                {imageItems.map((item, i) => (
                                                    <div className="cluster-image-showhighlight">
                                                        <div style={{color:"black"}}>
                                                            {item.highlight}
                                                        </div>
                                                        <div style={{color:"rgba(144, 180, 75)"}}>
                                                            {item.annotation}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div> : '';
                                    })()}
                                </div>
                            )}
                        </div>
                    )}
                </div>


            </div>
        </>
    );
}
