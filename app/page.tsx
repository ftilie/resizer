import { LandingSections } from "./components/Landing";
import { Resizer } from "./components/Resizer";

export default function Home() {
  return (
    <Resizer>
      <LandingSections />
    </Resizer>
  );
}
