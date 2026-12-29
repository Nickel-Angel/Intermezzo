import { AppRegistry } from "react-native";
import { name } from "./app.json";
import "./index";
AppRegistry.runApplication(name, {
  rootTag: document.getElementById("root"),
});
