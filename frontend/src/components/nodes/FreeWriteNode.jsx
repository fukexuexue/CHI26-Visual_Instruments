import { useMemo } from 'react';
import { NodeResizer } from '@xyflow/react';
import { pointsToPath } from '../utils/Path.jsx';
import "../../style/Nodes.css"

export function FreeWriteNode({ data, width, height, selected, dragging }) {
    const scaleX = (width ?? 1) / data.initialSize.width;
    const scaleY = (height ?? 1) / data.initialSize.height;

    const points = useMemo(
        () =>
            data.points.map((point) => [
                point[0] * scaleX,
                point[1] * scaleY,
                point[2],
            ]),
        [data.points, scaleX, scaleY],
    );

    return (
        <>
            <NodeResizer isVisible={selected && !dragging} />
            <svg
                width={width}
                height={height}
                style={{
                    pointerEvents: selected ? 'auto' : 'none',
                }}
            >
                <path
                    style={{
                        pointerEvents: 'visiblePainted',
                        cursor: 'pointer',
                    }}
                    d={pointsToPath(points)}
                    fill="#474AFF"
                />
            </svg>
        </>
    );
}
