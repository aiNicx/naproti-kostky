/* ========================================
   Naproti Kostky - Online Provider Contract
   Defines provider API for online sessions.
   ======================================== */

export class OnlineProviderContract {
    createRoom(_userName) {
        throw new Error('Not implemented');
    }

    joinRoom(_userName, _roomCode) {
        throw new Error('Not implemented');
    }

    leaveRoom(_roomCode, _userId) {
        throw new Error('Not implemented');
    }

    setReady(_roomCode, _userId, _ready) {
        throw new Error('Not implemented');
    }

    startRoom(_roomCode, _userId) {
        throw new Error('Not implemented');
    }

    getRoom(_roomCode) {
        throw new Error('Not implemented');
    }

    listReconnectableRooms() {
        throw new Error('Not implemented');
    }

    subscribeRoom(_roomCode, _callback) {
        throw new Error('Not implemented');
    }
}

export default OnlineProviderContract;
