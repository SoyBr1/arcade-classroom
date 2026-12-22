/* PeerJS-compatible room transport backed by Firebase Realtime Database. */
(function () {
  const wait = (fn, value) => setTimeout(() => fn(value), 0);

  class CloudConnection {
    constructor(peer, remoteUid, isHost) {
      this.peer = peer;
      this.remoteUid = remoteUid;
      this.isHost = isHost;
      this.open = false;
      this.listening = false;
      this.handlers = Object.create(null);
      this.roomRef = firebase.database().ref(`transport/${peer.roomId}`);
      this.inbox = this.roomRef.child(`messages/${peer.uid}`);
      this.onMessage = snap => {
        const packet = snap.val();
        if (!packet || packet.from !== remoteUid) return;
        this.emit("data", packet.data);
        snap.ref.remove().catch(() => {});
      };
      this.onRoomState = snap => { if (!snap.exists() && this.open) { this.open = false; this.inbox.off("child_added", this.onMessage); this.emit("close"); } };
    }
    on(name, callback) {
      (this.handlers[name] ||= []).push(callback);
      if (name === "data" && this.open) this.startListening();
      return this;
    }
    emit(name, value) { (this.handlers[name] || []).forEach(callback => callback(value)); }
    startListening() {
      if (this.listening) return;
      this.listening = true;
      this.inbox.on("child_added", this.onMessage);
    }
    openNow() {
      if (this.open) return;
      this.open = true;
      this.startListening();
      this.roomRef.on("value", this.onRoomState);
      this.emit("open");
    }
    send(data) {
      if (!this.open) return;
      this.roomRef.child(`messages/${this.remoteUid}`).push({ from: this.peer.uid, data, at: Date.now() }).catch(error => this.emit("error", error));
    }
    close() {
      if (!this.open) return;
      this.open = false;
      this.listening = false;
      this.inbox.off("child_added", this.onMessage);
      this.roomRef.off("value", this.onRoomState);
      if (!this.isHost) this.roomRef.child(`peers/${this.peer.uid}`).remove().catch(() => {});
      this.emit("close");
    }
  }

  class CloudPeer {
    constructor(idOrOptions) {
      this.handlers = Object.create(null);
      this.connections = [];
      this.destroyed = false;
      this.uid = firebase.auth().currentUser.uid;
      this.isHost = typeof idOrOptions === "string";
      this.roomId = this.isHost ? idOrOptions : null;
      this.id = this.isHost ? idOrOptions : this.uid;
      this.roomRef = null;
      if (this.isHost) this.openHostRoom();
      else wait(() => this.emit("open", this.id));
    }
    on(name, callback) { (this.handlers[name] ||= []).push(callback); return this; }
    emit(name, value) { (this.handlers[name] || []).forEach(callback => callback(value)); }
    async openHostRoom() {
      this.roomRef = firebase.database().ref(`transport/${this.roomId}`);
      try {
        const result = await this.roomRef.transaction(current => current === null ? { owner: this.uid, createdAt: firebase.database.ServerValue.TIMESTAMP } : undefined);
        if (!result.committed) { this.emit("error", { type: "unavailable-id", message: "Ese código ya está ocupado." }); return; }
        await this.roomRef.onDisconnect().remove();
        this.peerRef = this.roomRef.child("peers");
        this.onPeerAdded = snap => {
          const remoteUid = snap.key;
          if (!remoteUid || remoteUid === this.uid || this.connections.some(c => c.remoteUid === remoteUid)) return;
          const connection = new CloudConnection(this, remoteUid, true);
          this.connections.push(connection);
          this.emit("connection", connection);
          wait(() => connection.openNow());
        };
        this.onPeerRemoved = snap => {
          const connection = this.connections.find(item => item.remoteUid === snap.key);
          if (connection?.open) { connection.open = false; connection.inbox.off("child_added", connection.onMessage); connection.roomRef.off("value", connection.onRoomState); connection.emit("close"); }
        };
        this.peerRef.on("child_added", this.onPeerAdded);
        this.peerRef.on("child_removed", this.onPeerRemoved);
        this.emit("open", this.id);
      } catch (error) { this.emit("error", { type: "network", message: error.message }); }
    }
    connect(roomId) {
      const connection = new CloudConnection(this, roomId, false);
      this.connections.push(connection);
      (async () => {
        try {
          const roomRef = firebase.database().ref(`transport/${roomId}`);
          const room = await roomRef.once("value");
          if (!room.exists()) throw new Error("No existe esa sala. Revisa el código o crea otra.");
          connection.remoteUid = room.val().owner;
          connection.roomRef = roomRef;
          connection.inbox = roomRef.child(`messages/${this.uid}`);
          await connection.inbox.remove();
          const presence = roomRef.child(`peers/${this.uid}`);
          await presence.set({ joinedAt: firebase.database.ServerValue.TIMESTAMP });
          await presence.onDisconnect().remove();
          connection.openNow();
        } catch (error) { connection.emit("error", error); }
      })();
      return connection;
    }
    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      if (this.isHost && this.roomRef) {
        this.connections.forEach(connection => { connection.open = false; connection.listening = false; connection.inbox.off("child_added", connection.onMessage); connection.roomRef.off("value", connection.onRoomState); connection.emit("close"); });
        this.peerRef?.off("child_added", this.onPeerAdded);
        this.peerRef?.off("child_removed", this.onPeerRemoved);
        this.roomRef.onDisconnect().cancel().catch(() => {});
        this.roomRef.remove().catch(() => {});
      } else {
        this.connections.forEach(connection => connection.close());
      }
    }
  }
  window.Peer = CloudPeer;
})();
