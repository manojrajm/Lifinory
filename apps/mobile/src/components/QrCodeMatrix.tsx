import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import QRCode from 'qrcode';

interface QrCodeMatrixProps {
  value: string;
  size?: number;
}

/**
 * Renders a crisp scannable SVG QR code offline with zero network dependency.
 */
export function QrCodeMatrix({ value, size = 188 }: QrCodeMatrixProps) {
  const matrix = useMemo(() => {
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
      const count = qr.modules.size;
      const data = qr.modules.data;
      const cells: { x: number; y: number }[] = [];
      for (let row = 0; row < count; row++) {
        for (let col = 0; col < count; col++) {
          if (data[row * count + col]) {
            cells.push({ x: col, y: row });
          }
        }
      }
      return { count, cells };
    } catch {
      return { count: 21, cells: [] };
    }
  }, [value]);

  const quietZone = 2;
  const totalModules = matrix.count + quietZone * 2;
  const cellSize = size / totalModules;

  return (
    <View style={[styles.frame, { width: size + 20, height: size + 20 }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Rect x={0} y={0} width={size} height={size} fill="#FFFFFF" />
        {matrix.cells.map((cell, idx) => (
          <Rect
            key={idx}
            x={(cell.x + quietZone) * cellSize}
            y={(cell.y + quietZone) * cellSize}
            width={cellSize + 0.15}
            height={cellSize + 0.15}
            fill="#071121"
          />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 6,
  },
});
