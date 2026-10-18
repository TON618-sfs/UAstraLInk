let statusConnect = document.getElementById("status-connect");
let connectButton = document.getElementById("connect-btn");
let statusCheck = false;


connectButton.addEventListener('click', function() {
    statusCheck = !statusCheck;
    if(statusCheck){
        statusConnect.textContent = "connected";
        connectButton.textContent = "disconnect";
    }
    else {
        statusConnect.textContent = "disconnected";
        connectButton.textContent = "connect";
    }
    console.log(statusCheck);
})