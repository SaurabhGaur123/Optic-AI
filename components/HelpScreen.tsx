import React from "react";
import { View, Text, StyleSheet } from "react-native";

const HelpScreen = () => (
  <View style={styles.container}>
    <Text style={styles.header}>Help & Commands</Text>
    <Text style={styles.text}>
      You can say things like:
      {"\n"}- "Upload document"
      {"\n"}- "Generate summary"
      {"\n"}- "Play audio"
      {"\n"}- "Go back"
      {"\n"}- "Help"
    </Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  header: { fontSize: 22, fontWeight: "bold", color: "#00204a", marginBottom: 15 },
  text: { fontSize: 16, color: "#333", lineHeight: 24, textAlign: "center" },
});

export default HelpScreen;
