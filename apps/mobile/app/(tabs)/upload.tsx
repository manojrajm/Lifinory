import React from 'react';
import { View } from 'react-native';

/**
 * Center tab placeholder for CurvedTabBar's `+` FAB slot.
 * Pressing `+` opens the expandable `/upload` bottom sheet route directly.
 */
export default function UploadTabPlaceholder() {
  return <View style={{ flex: 1, backgroundColor: '#040914' }} />;
}
