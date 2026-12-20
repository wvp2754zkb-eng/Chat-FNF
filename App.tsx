import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform,
  SafeAreaView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity,
  View, Share
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";

type Role = "user" | "assistant";
type Message = { id: string; role: Role; content: string; createdAt: number };
type Chat = { id: string; title: string; messages: Message[]; updatedAt: number };

const STORAGE_KEY = "chatgbd.chats.v1";
const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3001";
const RED = "#F04452";

function makeId() { return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }
function newChat(): Chat {
  return { id: makeId(), title: "New conversation", messages: [], updatedAt: Date.now() };
}

export default function App() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        const saved: Chat[] = raw ? JSON.parse(raw) : [];
        const initial = saved.length ? saved : [newChat()];
        setChats(initial);
        setActiveId(initial[0].id);
      } catch {
        const initial = [newChat()];
        setChats(initial);
        setActiveId(initial[0].id);
      }
    })();
  }, []);

  useEffect(() => {
    if (chats.length) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(chats)).catch(() => {});
  }, [chats]);

  const activeChat = useMemo(() => chats.find(c => c.id === activeId), [chats, activeId]);
  const messages = activeChat?.messages ?? [];

  function updateChat(id: string, updater: (chat: Chat) => Chat) {
    setChats(current => current.map(chat => chat.id === id ? updater(chat) : chat));
  }

  function startNewChat() {
    const chat = newChat();
    setChats(current => [chat, ...current]);
    setActiveId(chat.id);
    setDraft("");
    setDrawerOpen(false);
  }

  async function sendMessage() {
    const content = draft.trim();
    if (!content || loading || !activeChat) return;

    const userMessage: Message = { id: makeId(), role: "user", content, createdAt: Date.now() };
    const assistantId = makeId();
    const history = [...messages, userMessage];
    updateChat(activeChat.id, chat => ({
      ...chat,
      title: chat.messages.length ? chat.title : content.slice(0, 38),
      messages: [...chat.messages, userMessage, {
        id: assistantId, role: "assistant", content: "", createdAt: Date.now()
      }],
      updatedAt: Date.now()
    }));
    setDraft("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.map(({ role, content: text }) => ({ role, content: text }))
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The assistant could not respond.");
      const answer = String(data.answer || "").trim();
      if (!answer) throw new Error("The assistant returned an empty response.");
      updateChat(activeChat.id, chat => ({
        ...chat,
        messages: chat.messages.map(m => m.id === assistantId ? { ...m, content: answer } : m),
        updatedAt: Date.now()
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Network error. Check your connection.";
      updateChat(activeChat.id, chat => ({
        ...chat,
        messages: chat.messages.map(m => m.id === assistantId
          ? { ...m, content: `I couldn't complete that request. ${message}` } : m)
      }));
    } finally {
      setLoading(false);
    }
  }

  async function copyMessage(content: string) {
    await Clipboard.setStringAsync(content);
    Alert.alert("Copied", "Message copied to clipboard.");
  }

  async function shareChat() {
    const transcript = messages.map(m => `${m.role === "user" ? "You" : "chatgbd"}:\n${m.content}`).join("\n\n");
    if (transcript) await Share.share({ message: transcript });
  }

  function deleteChat(id: string) {
    Alert.alert("Delete conversation?", "This permanently removes this conversation from this device.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => {
        const remaining = chats.filter(c => c.id !== id);
        const next = remaining.length ? remaining : [newChat()];
        setChats(next);
        if (activeId === id) setActiveId(next[0].id);
      }}
    ]);
  }

  const renderMessage = ({ item }: { item: Message }) => (
    <View style={[styles.messageRow, item.role === "user" ? styles.userRow : styles.assistantRow]}>
      {item.role === "assistant" && <View style={styles.avatar}><Text style={styles.avatarText}>C</Text></View>}
      <View style={[styles.bubble, item.role === "user" ? styles.userBubble : styles.assistantBubble]}>
        {item.content ? <Text selectable style={styles.messageText}>{item.content}</Text> :
          <View style={styles.thinking}><ActivityIndicator size="small" color={RED}/><Text style={styles.muted}>Thinking…</Text></View>}
        {!!item.content && <TouchableOpacity onPress={() => copyMessage(item.content)} style={styles.copyButton}>
          <Text style={styles.copyText}>Copy</Text>
        </TouchableOpacity>}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ExpoStatusBar style="light"/>
      <StatusBar barStyle="light-content" backgroundColor="#09090B"/>
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerButton} onPress={() => setDrawerOpen(v => !v)}>
          <Text style={styles.headerIcon}>☰</Text>
        </TouchableOpacity>
        <View style={styles.brandWrap}>
          <Text style={styles.brand}>chat<Text style={styles.brandAccent}>gbd</Text></Text>
          <Text style={styles.tagline}>YOUR AI CONVERSATION SPACE</Text>
        </View>
        <TouchableOpacity style={styles.headerButton} onPress={shareChat}>
          <Text style={styles.headerIcon}>↗</Text>
        </TouchableOpacity>
      </View>

      {drawerOpen && <View style={styles.drawer}>
        <TouchableOpacity style={styles.newChatButton} onPress={startNewChat}>
          <Text style={styles.newChatText}>＋  New chat</Text>
        </TouchableOpacity>
        <Text style={styles.drawerHeading}>RECENT CONVERSATIONS</Text>
        <FlatList data={chats} keyExtractor={c => c.id} renderItem={({ item }) => (
          <View style={[styles.chatItem, item.id === activeId && styles.chatItemActive]}>
            <TouchableOpacity style={styles.chatSelect} onPress={() => { setActiveId(item.id); setDrawerOpen(false); }}>
              <Text numberOfLines={1} style={styles.chatTitle}>{item.title}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => deleteChat(item.id)}><Text style={styles.deleteText}>×</Text></TouchableOpacity>
          </View>
        )}/>
      </View>}

      <KeyboardAvoidingView style={styles.content} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={8}>
        {messages.length === 0 ? (
          <View style={styles.welcome}>
            <View style={styles.logoMark}><Text style={styles.logoMarkText}>C</Text></View>
            <Text style={styles.welcomeTitle}>What can I help you with?</Text>
            <Text style={styles.welcomeSubtitle}>Ask a question, explore an idea, or get something done.</Text>
            <View style={styles.suggestions}>
              {["Explain a tricky concept","Help me write something","Create a study plan","Debug my code"].map(s => (
                <TouchableOpacity key={s} style={styles.suggestion} onPress={() => setDraft(s)}>
                  <Text style={styles.suggestionText}>{s}</Text><Text style={styles.suggestionArrow}>↗</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : (
          <FlatList ref={listRef} data={messages} keyExtractor={m => m.id} renderItem={renderMessage}
            contentContainerStyle={styles.messageList} onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}/>
        )}
        <View style={styles.composerWrap}>
          <View style={styles.composer}>
            <TextInput value={draft} onChangeText={setDraft} placeholder="Message chatgbd…"
              placeholderTextColor="#777780" style={styles.input} multiline maxLength={8000}
              editable={!loading} onSubmitEditing={sendMessage} blurOnSubmit={false}/>
            <TouchableOpacity onPress={sendMessage} disabled={!draft.trim() || loading} style={[styles.sendButton, (!draft.trim() || loading) && styles.sendDisabled]}>
              {loading ? <ActivityIndicator color="#fff"/> : <Text style={styles.sendIcon}>↑</Text>}
            </TouchableOpacity>
          </View>
          <Text style={styles.disclaimer}>chatgbd can make mistakes. Check important information.</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#09090B" },
  header: { height: 68, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: "#25252B", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: "#17171C" },
  headerIcon: { color: "#F4F4F5", fontSize: 22 },
  brandWrap: { alignItems: "center" },
  brand: { color: "#FAFAFA", fontSize: 23, fontWeight: "800", letterSpacing: -1 },
  brandAccent: { color: RED },
  tagline: { color: "#777780", fontSize: 8, letterSpacing: 1.5, marginTop: 1 },
  content: { flex: 1 },
  welcome: { flex: 1, justifyContent: "center", paddingHorizontal: 22, paddingBottom: 30 },
  logoMark: { alignSelf: "center", width: 62, height: 62, borderRadius: 21, backgroundColor: "#321217", borderWidth: 1, borderColor: "#7E2933", alignItems: "center", justifyContent: "center", marginBottom: 24 },
  logoMarkText: { color: "#FF6570", fontSize: 34, fontWeight: "900" },
  welcomeTitle: { color: "#FAFAFA", fontSize: 26, fontWeight: "700", textAlign: "center", letterSpacing: -0.8 },
  welcomeSubtitle: { color: "#92929B", fontSize: 14, textAlign: "center", marginTop: 10, lineHeight: 21 },
  suggestions: { marginTop: 30, gap: 10 },
  suggestion: { borderWidth: 1, borderColor: "#303037", backgroundColor: "#141418", borderRadius: 14, padding: 15, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  suggestionText: { color: "#D4D4D8", fontSize: 14 },
  suggestionArrow: { color: RED, fontSize: 18 },
  messageList: { paddingHorizontal: 14, paddingTop: 20, paddingBottom: 20, gap: 18 },
  messageRow: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
  userRow: { justifyContent: "flex-end" },
  assistantRow: { justifyContent: "flex-start" },
  avatar: { width: 28, height: 28, borderRadius: 10, backgroundColor: "#321217", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#FF7881", fontWeight: "800" },
  bubble: { maxWidth: "86%", borderRadius: 17, padding: 13 },
  userBubble: { backgroundColor: "#382025", borderTopRightRadius: 5 },
  assistantBubble: { backgroundColor: "#17171C", borderTopLeftRadius: 5, borderWidth: 1, borderColor: "#292930" },
  messageText: { color: "#EEEEF0", fontSize: 15, lineHeight: 23 },
  thinking: { flexDirection: "row", alignItems: "center", gap: 9 },
  muted: { color: "#A1A1AA", fontSize: 13 },
  copyButton: { alignSelf: "flex-start", marginTop: 10, paddingVertical: 3 },
  copyText: { color: "#A1A1AA", fontSize: 11 },
  composerWrap: { paddingHorizontal: 13, paddingTop: 10, paddingBottom: 8, borderTopWidth: 1, borderTopColor: "#25252B" },
  composer: { minHeight: 54, borderWidth: 1, borderColor: "#45454E", borderRadius: 18, backgroundColor: "#17171C", flexDirection: "row", alignItems: "center", paddingLeft: 15, paddingRight: 7 },
  input: { flex: 1, color: "#FAFAFA", fontSize: 15, maxHeight: 120, paddingTop: 12, paddingBottom: 12 },
  sendButton: { width: 39, height: 39, borderRadius: 13, backgroundColor: RED, alignItems: "center", justifyContent: "center" },
  sendDisabled: { opacity: 0.4 },
  sendIcon: { color: "#FFFFFF", fontSize: 24, fontWeight: "700", marginTop: -2 },
  disclaimer: { textAlign: "center", color: "#66666F", fontSize: 10, marginTop: 8 },
  drawer: { position: "absolute", zIndex: 5, top: 68, bottom: 0, left: 0, width: "82%", backgroundColor: "#111115", borderRightWidth: 1, borderRightColor: "#38383F", padding: 15 },
  newChatButton: { backgroundColor: "#3A171D", borderWidth: 1, borderColor: "#8E303B", padding: 14, borderRadius: 12 },
  newChatText: { color: "#FF7B84", fontWeight: "700", fontSize: 15 },
  drawerHeading: { color: "#777780", fontSize: 10, letterSpacing: 1.4, marginTop: 24, marginBottom: 10 },
  chatItem: { flexDirection: "row", alignItems: "center", padding: 10, borderRadius: 9 },
  chatItemActive: { backgroundColor: "#292025" },
  chatSelect: { flex: 1 },
  chatTitle: { color: "#D4D4D8", fontSize: 13 },
  deleteText: { color: "#E46A73", fontSize: 22, paddingHorizontal: 8 }
});