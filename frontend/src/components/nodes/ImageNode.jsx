import React from 'react';
import { Handle, Position, NodeResizer } from '@xyflow/react';
import '../../style/Nodes.css';

function ImageNode({ data }) {
    return (
        <div className="image-node">

            {/*<Handle type="target" position="left" style={{background: '#D3D3D3'}}/>*/}
            <img src={data.imageSrc} alt="Cropped" style={{ width: '160px', height: '160px', objectFit: 'contain' }} />
            {/*<Handle type="source" position="right" style={{background: '#D3D3D3'}}/>*/}
        </div>
    );
}

export default ImageNode;
