import {useState} from"react";
export default function TodoList(){
    let[todos,setTodos]=useState(["Sample Task"])
    let [newTodo,setNewTodo]=useState("");

    let addNewTask=()=>{
        setTodos([...todos,newTodo]);
    }
    let updateTodoValue=(event)=>{
        setNewTodo(event.target.value);
    }



    return(
        <div>
            <h4>TODO LIST</h4>
            <br />
            <input placeholder="Add a Task" value={newTodo} onChange={updateTodoValue}></input>
            <br />
            <button onClick={addNewTask}>ADD</button>

            
            <ul>
                {
                    todos.map((todo)=>(
                        <li>{todo}</li>
                    )) }

            </ul>
        
        </div>
    )
};