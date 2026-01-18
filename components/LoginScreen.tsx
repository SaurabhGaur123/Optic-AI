import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../App";

type LoginScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, "Login">;

const LoginScreen = () => {
  const navigation = useNavigation<LoginScreenNavigationProp>();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = () => {
    if (!email || !password) {
      Alert.alert("Missing Fields", "Please fill in all fields.");
      return;
    }
    Alert.alert("Welcome", `Hello ${name || "User"} 👋`);
    navigation.navigate("Main");
  };

  const handleSignup = () => {
    Alert.alert("Sign Up", "Navigating to main screen (mock).");
    navigation.navigate("Main");
  };

  return (
    <LinearGradient
      colors={["#004e92", "#000428"]}
      style={styles.gradient}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.header}>Optic AI</Text>

          <View style={styles.introBox}>
            <Text style={styles.introHeading}>
              THE WORLD IS FULL OF KNOWLEDGE, BUT ACCESS IS UNEQUAL
            </Text>
            <Text style={styles.introText}>
              This application will empower visually impaired users and enhance
              productivity by transforming lengthy content into accessible summaries.
              Users can either upload a document or start a recording to capture a query.
            </Text>
          </View>

          <TextInput
            style={styles.input}
            placeholder="Name"
            placeholderTextColor="#ccc"
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#ccc"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#ccc"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <TouchableOpacity style={styles.buttonPrimary} onPress={handleLogin}>
            <Text style={styles.buttonPrimaryText}>Log In</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.buttonSecondary} onPress={handleSignup}>
            <Text style={styles.buttonSecondaryText}>Sign Up</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  gradient: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  header: {
    fontSize: 36,
    color: "#fff",
    fontWeight: "bold",
    marginBottom: 25,
    textAlign: "center",
  },
  introBox: {
    backgroundColor: "#00204a",
    borderRadius: 12,
    padding: 15,
    marginBottom: 30,
    width: "100%",
  },
  introHeading: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 10,
    textTransform: "uppercase",
    textAlign: "center",
  },
  introText: {
    color: "#d0d0d0",
    fontSize: 13,
    lineHeight: 20,
    textAlign: "justify",
  },
  input: {
    backgroundColor: "#001a35",
    color: "#fff",
    borderRadius: 8,
    padding: 15,
    width: "100%",
    marginVertical: 8,
    fontSize: 16,
  },
  buttonPrimary: {
    backgroundColor: "#e0e0e0",
    borderRadius: 8,
    padding: 15,
    width: "100%",
    marginTop: 20,
    alignItems: "center",
  },
  buttonPrimaryText: {
    color: "#001a35",
    fontSize: 18,
    fontWeight: "bold",
  },
  buttonSecondary: {
    backgroundColor: "#ccc",
    borderRadius: 8,
    padding: 15,
    width: "100%",
    marginTop: 10,
    alignItems: "center",
  },
  buttonSecondaryText: {
    color: "#001a35",
    fontSize: 18,
    fontWeight: "bold",
  },
});

export default LoginScreen;
